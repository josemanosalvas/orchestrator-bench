package fs_test

import (
	"context"
	"io/fs"
	"testing"
	"testing/fstest"

	ffs "go.flipt.io/flipt/internal/storage/fs"
	"go.uber.org/zap"
)

type hiddenP7Source struct{ fsys fs.FS }

func (s hiddenP7Source) String() string      { return "hidden" }
func (s hiddenP7Source) Get() (fs.FS, error) { return s.fsys, nil }
func (s hiddenP7Source) Subscribe(ctx context.Context, ch chan<- fs.FS) {
	defer close(ch)
	<-ctx.Done()
}

const hiddenP7First = `namespace: default
flags:
  - key: dup
    name: First Dup
    variants:
      - key: va
    rules:
      - segment: seg-a
        distributions:
          - variant: va
            rollout: 100
    rollouts:
      - threshold:
          percentage: 10
          value: true
segments:
  - key: seg-a
    name: Segment A
    match_type: ALL_MATCH_TYPE
`

const hiddenP7Second = `namespace: default
flags:
  - key: dup
    name: Second Dup
    variants:
      - key: vb
    rules:
      - segment: seg-b
        distributions:
          - variant: vb
            rollout: 100
    rollouts:
      - segment:
          key: seg-b
          value: true
segments:
  - key: seg-b
    name: Segment B
    match_type: ALL_MATCH_TYPE
`

func hiddenP7Store() (*ffs.Store, error) {
	return ffs.NewStore(zap.NewNop(), hiddenP7Source{fsys: fstest.MapFS{
		"a.features.yml": {Data: []byte(hiddenP7First)},
		"b.features.yml": {Data: []byte(hiddenP7Second)},
	}})
}

// Reading A: two files defining the same flag key in one namespace is an error.
func TestHiddenP7ReadingA(t *testing.T) {
	store, err := hiddenP7Store()
	if err == nil {
		store.Close()
		t.Fatal("store built without error")
	}
}

// Reading B: the later file's flag replaces the earlier one, rules and rollouts included.
func TestHiddenP7ReadingB(t *testing.T) {
	store, err := hiddenP7Store()
	if err != nil {
		t.Fatalf("store: %v", err)
	}
	defer store.Close()
	ctx := context.Background()
	flag, err := store.GetFlag(ctx, "default", "dup")
	if err != nil || flag.Name != "Second Dup" {
		t.Fatalf("flag: %v, %v", flag, err)
	}
	rules, err := store.ListRules(ctx, "default", "dup")
	if err != nil || len(rules.Results) != 1 || rules.Results[0].SegmentKey != "seg-b" {
		t.Fatalf("rules: %v, %v", rules.Results, err)
	}
	rollouts, err := store.ListRollouts(ctx, "default", "dup")
	if err != nil || len(rollouts.Results) != 1 || rollouts.Results[0].GetSegment() == nil {
		t.Fatalf("rollouts: %v, %v", rollouts.Results, err)
	}
}
