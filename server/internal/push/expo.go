package push

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

// Message is one notification to one device.
type Message struct {
	To    string         `json:"to"`
	Title string         `json:"title"`
	Body  string         `json:"body"`
	Data  map[string]any `json:"data,omitempty"`
	Sound string         `json:"sound,omitempty"`
}

// Result is the outcome for one message, in the same order as sent.
type Result struct {
	OK bool
	// DeviceGone is true when the token is no longer valid and should be deleted.
	DeviceGone bool
	Error      string
}

// Sender delivers messages. Tests use a fake.
type Sender interface {
	Send(ctx context.Context, msgs []Message) ([]Result, error)
}

// Expo sends through https://exp.host. AccessToken is optional
// (needed only if "enhanced push security" is turned on in Expo).
type Expo struct {
	AccessToken string
	URL         string // default Expo endpoint when empty
	Client      *http.Client
}

const expoURL = "https://exp.host/--/api/v2/push/send"

func (e Expo) Send(ctx context.Context, msgs []Message) ([]Result, error) {
	out := make([]Result, 0, len(msgs))
	for start := 0; start < len(msgs); start += 100 { // Expo takes at most 100 per request
		end := min(start+100, len(msgs))
		res, err := e.send(ctx, msgs[start:end])
		if err != nil {
			return nil, err
		}
		out = append(out, res...)
	}
	return out, nil
}

func (e Expo) send(ctx context.Context, msgs []Message) ([]Result, error) {
	body, _ := json.Marshal(msgs)
	url := e.URL
	if url == "" {
		url = expoURL
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	if e.AccessToken != "" {
		req.Header.Set("Authorization", "Bearer "+e.AccessToken)
	}
	c := e.Client
	if c == nil {
		c = &http.Client{Timeout: 15 * time.Second}
	}
	resp, err := c.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("expo push: HTTP %d: %s", resp.StatusCode, raw)
	}
	var parsed struct {
		Data []struct {
			Status  string `json:"status"`
			Message string `json:"message"`
			Details struct {
				Error string `json:"error"`
			} `json:"details"`
		} `json:"data"`
	}
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return nil, fmt.Errorf("expo push: bad response: %w", err)
	}
	if len(parsed.Data) != len(msgs) {
		return nil, fmt.Errorf("expo push: got %d results for %d messages", len(parsed.Data), len(msgs))
	}
	out := make([]Result, len(msgs))
	for i, d := range parsed.Data {
		out[i] = Result{
			OK:         d.Status == "ok",
			DeviceGone: d.Details.Error == "DeviceNotRegistered",
			Error:      d.Message,
		}
	}
	return out, nil
}
