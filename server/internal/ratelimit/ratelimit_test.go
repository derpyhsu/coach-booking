package ratelimit

import (
	"testing"
	"time"
)

func TestAllow(t *testing.T) {
	l := New(3, time.Minute)
	t0 := time.Date(2026, 11, 24, 0, 0, 0, 0, time.UTC)
	for i := range 3 {
		if ok, _ := l.Allow("a", t0); !ok {
			t.Fatalf("request %d refused", i)
		}
	}
	ok, wait := l.Allow("a", t0)
	if ok || wait != 20*time.Second {
		t.Fatalf("4th: ok=%v wait=%v, want refused with 20s", ok, wait)
	}
	if ok, _ := l.Allow("b", t0); !ok {
		t.Fatal("other key should have its own bucket")
	}
	if ok, _ := l.Allow("a", t0.Add(20*time.Second)); !ok {
		t.Fatal("a token should be back after 20s")
	}
	// idle buckets are swept
	l.Allow("c", t0.Add(10*time.Minute))
	if _, ok := l.buckets["a"]; ok {
		t.Fatal("idle bucket not swept")
	}
}
