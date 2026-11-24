// Package auth verifies Google / LINE sign-in tokens and issues our own tokens.
package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"google.golang.org/api/idtoken"
)

// Identity is who an external provider says the user is.
type Identity struct {
	Subject string
	Name    string
	Email   string
}

// Verifier checks an ID token from one sign-in provider.
type Verifier interface {
	Verify(ctx context.Context, idToken string) (Identity, error)
}

var ErrInvalidToken = errors.New("invalid token")

// Google verifies Google ID tokens for any of the given OAuth client IDs.
type Google struct{ ClientIDs []string }

func (g Google) Verify(ctx context.Context, tok string) (Identity, error) {
	for _, aud := range g.ClientIDs {
		p, err := idtoken.Validate(ctx, tok, aud)
		if err != nil {
			continue
		}
		name, _ := p.Claims["name"].(string)
		email, _ := p.Claims["email"].(string)
		return Identity{Subject: p.Subject, Name: name, Email: email}, nil
	}
	return Identity{}, ErrInvalidToken
}

// LINE verifies LINE Login ID tokens via LINE's verify endpoint.
type LINE struct {
	ChannelID string
	Client    *http.Client
}

func (l LINE) Verify(ctx context.Context, tok string) (Identity, error) {
	form := url.Values{"id_token": {tok}, "client_id": {l.ChannelID}}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://api.line.me/oauth2/v2.1/verify", strings.NewReader(form.Encode()))
	if err != nil {
		return Identity{}, err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	c := l.Client
	if c == nil {
		c = &http.Client{Timeout: 10 * time.Second}
	}
	resp, err := c.Do(req)
	if err != nil {
		return Identity{}, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return Identity{}, ErrInvalidToken
	}
	var body struct {
		Sub   string `json:"sub"`
		Name  string `json:"name"`
		Email string `json:"email"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil || body.Sub == "" {
		return Identity{}, ErrInvalidToken
	}
	return Identity{Subject: body.Sub, Name: body.Name, Email: body.Email}, nil
}

// Dev accepts tokens like "dev:alice:Alice" — local development only.
type Dev struct{}

func (Dev) Verify(_ context.Context, tok string) (Identity, error) {
	parts := strings.SplitN(tok, ":", 3)
	if len(parts) != 3 || parts[0] != "dev" || parts[1] == "" {
		return Identity{}, ErrInvalidToken
	}
	return Identity{Subject: parts[1], Name: parts[2]}, nil
}

// Tokens issues and checks our own access tokens.
type Tokens struct {
	Secret    []byte
	AccessTTL time.Duration
}

func (t Tokens) IssueAccess(userID int64, now time.Time) (string, error) {
	claims := jwt.RegisteredClaims{
		Subject:   strconv.FormatInt(userID, 10),
		IssuedAt:  jwt.NewNumericDate(now),
		ExpiresAt: jwt.NewNumericDate(now.Add(t.AccessTTL)),
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(t.Secret)
}

func (t Tokens) ParseAccess(s string, now time.Time) (int64, error) {
	tok, err := jwt.ParseWithClaims(s, &jwt.RegisteredClaims{}, func(*jwt.Token) (any, error) { return t.Secret, nil },
		jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}), jwt.WithTimeFunc(func() time.Time { return now }))
	if err != nil || !tok.Valid {
		return 0, ErrInvalidToken
	}
	sub, _ := tok.Claims.GetSubject()
	id, err := strconv.ParseInt(sub, 10, 64)
	if err != nil {
		return 0, ErrInvalidToken
	}
	return id, nil
}

// NewRefreshToken returns a random token and the hash to store.
func NewRefreshToken() (token, hash string, err error) {
	b := make([]byte, 32)
	if _, err = rand.Read(b); err != nil {
		return "", "", err
	}
	token = hex.EncodeToString(b)
	return token, HashToken(token), nil
}

func HashToken(token string) string {
	h := sha256.Sum256([]byte(token))
	return hex.EncodeToString(h[:])
}

// NewInviteCode returns a 12-character code without look-alike characters.
func NewInviteCode() (string, error) {
	const alphabet = "abcdefghjkmnpqrstuvwxyz23456789" // 31 chars, no i l o 0 1
	b := make([]byte, 12)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	out := make([]byte, 12)
	for i, v := range b {
		out[i] = alphabet[int(v)%len(alphabet)]
	}
	return string(out), nil
}

// MustSecret checks the signing secret is long enough.
func MustSecret(s string) ([]byte, error) {
	if len(s) < 32 {
		return nil, fmt.Errorf("JWT_SECRET must be at least 32 characters")
	}
	return []byte(s), nil
}
