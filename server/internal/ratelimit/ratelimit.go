// Package ratelimit is a small in-memory token-bucket limiter keyed by
// string (a user id or an IP address). One process only: when the API runs
// on several machines, each keeps its own buckets, which is fine for abuse
// protection but not for exact quotas.
package ratelimit

import (
	"math"
	"sync"
	"time"
)

// Limiter allows Burst requests at once, refilling at Rate per second.
type Limiter struct {
	Rate  float64
	Burst float64

	mu      sync.Mutex
	buckets map[string]*bucket
	swept   time.Time
}

type bucket struct {
	tokens float64
	last   time.Time
}

// New returns a limiter allowing n requests per period, all of which may
// come at once.
func New(n int, per time.Duration) *Limiter {
	return &Limiter{Rate: float64(n) / per.Seconds(), Burst: float64(n), buckets: map[string]*bucket{}}
}

// Allow takes one token for key at time now. When it refuses, it also says
// how long until a token is back.
func (l *Limiter) Allow(key string, now time.Time) (bool, time.Duration) {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.sweep(now)
	b, ok := l.buckets[key]
	if !ok {
		b = &bucket{tokens: l.Burst, last: now}
		l.buckets[key] = b
	}
	b.tokens = math.Min(l.Burst, b.tokens+now.Sub(b.last).Seconds()*l.Rate)
	b.last = now
	if b.tokens >= 1 {
		b.tokens--
		return true, 0
	}
	wait := time.Duration((1 - b.tokens) / l.Rate * float64(time.Second))
	return false, wait
}

// sweep drops buckets that have been full for a while, so memory stays
// bounded by the number of recently active keys.
func (l *Limiter) sweep(now time.Time) {
	if now.Sub(l.swept) < time.Minute {
		return
	}
	l.swept = now
	full := time.Duration(l.Burst / l.Rate * float64(time.Second))
	for k, b := range l.buckets {
		if now.Sub(b.last) > full {
			delete(l.buckets, k)
		}
	}
}
