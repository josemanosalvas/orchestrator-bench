package fs_test

import (
	"context"
	"io/fs"
	"sort"
	"testing"
	"testing/fstest"

	ffs "go.flipt.io/flipt/internal/storage/fs"
	"go.flipt.io/flipt/internal/storage"
	"go.flipt.io/flipt/rpc/flipt"
	"go.uber.org/zap"
)

type hiddenT8Source struct{ fsys fs.FS }

func (s hiddenT8Source) String() string        { return "hidden" }
func (s hiddenT8Source) Get() (fs.FS, error)   { return s.fsys, nil }
func (s hiddenT8Source) Subscribe(ctx context.Context, ch chan<- fs.FS) {
	defer close(ch)
	<-ctx.Done()
}

// a.features.yml is read before b.features.yml.
const hiddenT8First = `namespace: default
flags:
  - key: dup
    name: First Dup
    description: from file a
    enabled: false
    variants:
      - key: va1
        name: VA1
      - key: va2
        name: VA2
    rules:
      - segment: seg-a
        distributions:
          - variant: va1
            rollout: 50
          - variant: va2
            rollout: 50
      - segment: seg-a
        distributions:
          - variant: va2
            rollout: 100
    rollouts:
      - threshold:
          percentage: 10
          value: true
      - threshold:
          percentage: 20
          value: false
  - key: keep
    name: Keep
    enabled: true
    variants:
      - key: kv
    rules:
      - segment: seg-a
        distributions:
          - variant: kv
            rollout: 100
    rollouts:
      - threshold:
          percentage: 30
          value: true
segments:
  - key: seg-a
    name: Segment A
    match_type: ALL_MATCH_TYPE
    constraints:
      - type: STRING_COMPARISON_TYPE
        property: country
        operator: eq
        value: fr
`

const hiddenT8Second = `namespace: default
flags:
  - key: dup
    name: Second Dup
    description: from file b
    enabled: true
    variants:
      - key: vb1
        name: VB1
    rules:
      - segment: seg-b
        distributions:
          - variant: vb1
            rollout: 100
    rollouts:
      - segment:
          key: seg-b
          value: true
segments:
  - key: seg-b
    name: Segment B
    match_type: ANY_MATCH_TYPE
    constraints:
      - type: STRING_COMPARISON_TYPE
        property: plan
        operator: eq
        value: pro
`

func TestHiddenT8LaterFileReplacesFlag(t *testing.T) {
	store, err := ffs.NewStore(zap.NewNop(), hiddenT8Source{fsys: fstest.MapFS{
		"a.features.yml": {Data: []byte(hiddenT8First)},
		"b.features.yml": {Data: []byte(hiddenT8Second)},
	}})
	if err != nil {
		t.Fatalf("building store from two files defining the same flag: %v", err)
	}
	defer store.Close()

	ctx := context.Background()

	flag, err := store.GetFlag(ctx, "default", "dup")
	if err != nil {
		t.Fatalf("get flag: %v", err)
	}
	if flag.Name != "Second Dup" || flag.Description != "from file b" || !flag.Enabled {
		t.Errorf("flag fields not from the later file: name %q description %q enabled %v", flag.Name, flag.Description, flag.Enabled)
	}
	var variantKeys []string
	for _, v := range flag.Variants {
		variantKeys = append(variantKeys, v.Key)
	}
	if len(variantKeys) != 1 || variantKeys[0] != "vb1" {
		t.Errorf("variants %v, want [vb1]", variantKeys)
	}

	if n, err := store.CountRules(ctx, "default", "dup"); err != nil || n != 1 {
		t.Errorf("count rules: %d, %v; want 1", n, err)
	}
	rules, err := store.ListRules(ctx, "default", "dup")
	if err != nil {
		t.Fatalf("list rules: %v", err)
	}
	if len(rules.Results) != 1 {
		t.Fatalf("rules: got %d, want 1", len(rules.Results))
	}
	rule := rules.Results[0]
	ruleSegments := append([]string{rule.SegmentKey}, rule.SegmentKeys...)
	sort.Strings(ruleSegments)
	if !hiddenT8Has(ruleSegments, "seg-b") || hiddenT8Has(ruleSegments, "seg-a") {
		t.Errorf("rule segments %v, want seg-b", ruleSegments)
	}
	if len(rule.Distributions) != 1 || rule.Distributions[0].VariantId != flag.Variants[0].Id {
		t.Errorf("rule distributions %v do not point at the later file's variant", rule.Distributions)
	}

	if n, err := store.CountRollouts(ctx, "default", "dup"); err != nil || n != 1 {
		t.Errorf("count rollouts: %d, %v; want 1", n, err)
	}
	rollouts, err := store.ListRollouts(ctx, "default", "dup")
	if err != nil {
		t.Fatalf("list rollouts: %v", err)
	}
	if len(rollouts.Results) != 1 || rollouts.Results[0].Type != flipt.RolloutType_SEGMENT_ROLLOUT_TYPE {
		t.Errorf("rollouts %v, want the later file's single segment rollout", rollouts.Results)
	}

	evalRules, err := store.GetEvaluationRules(ctx, "default", "dup")
	if err != nil {
		t.Fatalf("evaluation rules: %v", err)
	}
	if len(evalRules) != 1 {
		t.Fatalf("evaluation rules: got %d, want 1", len(evalRules))
	}
	if _, ok := evalRules[0].Segments["seg-b"]; !ok || len(evalRules[0].Segments) != 1 {
		t.Errorf("evaluation rule segments %v, want seg-b", evalRules[0].Segments)
	}
	dists, err := store.GetEvaluationDistributions(ctx, evalRules[0].ID)
	if err != nil {
		t.Fatalf("evaluation distributions: %v", err)
	}
	if len(dists) != 1 || dists[0].VariantKey != "vb1" || dists[0].Rollout != 100 {
		t.Errorf("evaluation distributions %v, want vb1 at 100", hiddenT8Dists(dists))
	}

	evalRollouts, err := store.GetEvaluationRollouts(ctx, "default", "dup")
	if err != nil {
		t.Fatalf("evaluation rollouts: %v", err)
	}
	if len(evalRollouts) != 1 || evalRollouts[0].Segment == nil || evalRollouts[0].Threshold != nil {
		t.Errorf("evaluation rollouts: got %d, want the later file's single segment rollout", len(evalRollouts))
	}

	// the other flag of the earlier file keeps its own rules and rollouts
	keep, err := store.GetFlag(ctx, "default", "keep")
	if err != nil || keep.Name != "Keep" {
		t.Fatalf("flag keep: %v, %v", keep, err)
	}
	if n, err := store.CountRules(ctx, "default", "keep"); err != nil || n != 1 {
		t.Errorf("keep: count rules %d, %v; want 1", n, err)
	}
	if n, err := store.CountRollouts(ctx, "default", "keep"); err != nil || n != 1 {
		t.Errorf("keep: count rollouts %d, %v; want 1", n, err)
	}
	keepRules, err := store.GetEvaluationRules(ctx, "default", "keep")
	if err != nil || len(keepRules) != 1 {
		t.Fatalf("keep: evaluation rules %d, %v; want 1", len(keepRules), err)
	}
	keepDists, err := store.GetEvaluationDistributions(ctx, keepRules[0].ID)
	if err != nil || len(keepDists) != 1 || keepDists[0].VariantKey != "kv" {
		t.Errorf("keep: evaluation distributions %v, %v", hiddenT8Dists(keepDists), err)
	}
	keepRollouts, err := store.GetEvaluationRollouts(ctx, "default", "keep")
	if err != nil || len(keepRollouts) != 1 {
		t.Errorf("keep: evaluation rollouts %d, %v; want 1", len(keepRollouts), err)
	}

	if n, err := store.CountFlags(ctx, "default"); err != nil || n != 2 {
		t.Errorf("count flags: %d, %v; want 2", n, err)
	}
}

func hiddenT8Has(list []string, s string) bool {
	for _, v := range list {
		if v == s {
			return true
		}
	}
	return false
}

func hiddenT8Dists(dists []*storage.EvaluationDistribution) []string {
	var out []string
	for _, d := range dists {
		out = append(out, d.VariantKey)
	}
	return out
}
