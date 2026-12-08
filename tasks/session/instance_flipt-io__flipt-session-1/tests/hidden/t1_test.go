package ext_test

import (
	"context"
	"fmt"
	"strings"
	"sync"
	"testing"

	"go.flipt.io/flipt/internal/ext"
	"go.flipt.io/flipt/rpc/flipt"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// hiddenCountingCreator counts every Creator call and returns the resource each request describes.
type hiddenCountingCreator struct {
	mu    sync.Mutex
	calls map[string]int
	n     int
}

func (c *hiddenCountingCreator) hit(name string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.calls == nil {
		c.calls = map[string]int{}
	}
	c.calls[name]++
	c.n++
}

func (c *hiddenCountingCreator) total() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.n
}

func (c *hiddenCountingCreator) count(name string) int {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.calls[name]
}

func (c *hiddenCountingCreator) GetNamespace(_ context.Context, r *flipt.GetNamespaceRequest) (*flipt.Namespace, error) {
	c.hit("GetNamespace")
	return nil, status.Error(codes.NotFound, "namespace not found")
}

func (c *hiddenCountingCreator) CreateNamespace(_ context.Context, r *flipt.CreateNamespaceRequest) (*flipt.Namespace, error) {
	c.hit("CreateNamespace")
	return &flipt.Namespace{Key: r.Key, Name: r.Name}, nil
}

func (c *hiddenCountingCreator) CreateFlag(_ context.Context, r *flipt.CreateFlagRequest) (*flipt.Flag, error) {
	c.hit("CreateFlag")
	return &flipt.Flag{Key: r.Key, Name: r.Name, NamespaceKey: r.NamespaceKey, Type: r.Type, Enabled: r.Enabled}, nil
}

func (c *hiddenCountingCreator) CreateVariant(_ context.Context, r *flipt.CreateVariantRequest) (*flipt.Variant, error) {
	c.hit("CreateVariant")
	return &flipt.Variant{Id: "v-" + r.FlagKey + "-" + r.Key, Key: r.Key, FlagKey: r.FlagKey, NamespaceKey: r.NamespaceKey}, nil
}

func (c *hiddenCountingCreator) CreateSegment(_ context.Context, r *flipt.CreateSegmentRequest) (*flipt.Segment, error) {
	c.hit("CreateSegment")
	return &flipt.Segment{Key: r.Key, Name: r.Name, NamespaceKey: r.NamespaceKey, MatchType: r.MatchType}, nil
}

func (c *hiddenCountingCreator) CreateConstraint(_ context.Context, r *flipt.CreateConstraintRequest) (*flipt.Constraint, error) {
	c.hit("CreateConstraint")
	return &flipt.Constraint{Id: "c", SegmentKey: r.SegmentKey, NamespaceKey: r.NamespaceKey}, nil
}

func (c *hiddenCountingCreator) CreateRule(_ context.Context, r *flipt.CreateRuleRequest) (*flipt.Rule, error) {
	c.hit("CreateRule")
	return &flipt.Rule{Id: fmt.Sprintf("r-%s-%d", r.FlagKey, r.Rank), FlagKey: r.FlagKey, NamespaceKey: r.NamespaceKey, Rank: r.Rank}, nil
}

func (c *hiddenCountingCreator) CreateDistribution(_ context.Context, r *flipt.CreateDistributionRequest) (*flipt.Distribution, error) {
	c.hit("CreateDistribution")
	return &flipt.Distribution{Id: "d", RuleId: r.RuleId, VariantId: r.VariantId, Rollout: r.Rollout}, nil
}

func (c *hiddenCountingCreator) CreateRollout(_ context.Context, r *flipt.CreateRolloutRequest) (*flipt.Rollout, error) {
	c.hit("CreateRollout")
	return &flipt.Rollout{Id: "ro", FlagKey: r.FlagKey, NamespaceKey: r.NamespaceKey, Rank: r.Rank}, nil
}

const hiddenValidDoc = `version: "1.2"
flags:
  - key: flag1
    name: Flag One
    type: VARIANT_FLAG_TYPE
    enabled: true
    variants:
      - key: blue
        name: Blue
        attachment:
          pi: 3.14
      - key: green
        name: Green
    rules:
      - segment: seg1
        distributions:
          - variant: blue
            rollout: 60
          - variant: green
            rollout: 40
      - segments: [seg1, seg2]
        operator: AND_SEGMENT_OPERATOR
        distributions:
          - variant: green
            rollout: 100
  - key: flag2
    name: Flag Two
    type: BOOLEAN_FLAG_TYPE
    enabled: false
    rollouts:
      - description: segment rollout
        segment:
          key: seg1
          value: true
      - description: threshold rollout
        threshold:
          percentage: 50
          value: true
segments:
  - key: seg1
    name: Segment One
    match_type: ALL_MATCH_TYPE
    constraints:
      - type: STRING_COMPARISON_TYPE
        property: country
        operator: eq
        value: fr
  - key: seg2
    name: Segment Two
    match_type: ANY_MATCH_TYPE
    constraints:
      - type: NUMBER_COMPARISON_TYPE
        property: age
        operator: gt
        value: "30"
`

func hiddenImport(t *testing.T, doc string, opts ...ext.ImportOpt) (*hiddenCountingCreator, error) {
	t.Helper()
	c := &hiddenCountingCreator{}
	err := ext.NewImporter(c, opts...).Import(context.Background(), strings.NewReader(doc))
	return c, err
}

func TestHiddenT1DryRunValid(t *testing.T) {
	cases := map[string][]ext.ImportOpt{
		"dry run":                       {ext.WithDryRun()},
		"dry run, namespace":            {ext.WithDryRun(), ext.WithNamespace("x")},
		"dry run, create namespace":     {ext.WithDryRun(), ext.WithCreateNamespace()},
		"dry run, namespace and create": {ext.WithNamespace("x"), ext.WithCreateNamespace(), ext.WithDryRun()},
	}
	for name, opts := range cases {
		t.Run(name, func(t *testing.T) {
			c, err := hiddenImport(t, hiddenValidDoc, opts...)
			if err != nil {
				t.Fatalf("valid document: got error %v", err)
			}
			if c.total() != 0 {
				t.Fatalf("dry run called the Creator: %v", c.calls)
			}
		})
	}

	t.Run("document namespace with create namespace", func(t *testing.T) {
		doc := "namespace: x\n" + hiddenValidDoc
		c, err := hiddenImport(t, doc, ext.WithDryRun(), ext.WithNamespace("x"), ext.WithCreateNamespace())
		if err != nil {
			t.Fatalf("valid document: got error %v", err)
		}
		if c.total() != 0 {
			t.Fatalf("dry run called the Creator: %v", c.calls)
		}
	})
}

func TestHiddenT1WithoutDryRunUnchanged(t *testing.T) {
	c, err := hiddenImport(t, hiddenValidDoc)
	if err != nil {
		t.Fatalf("import: %v", err)
	}
	want := map[string]int{
		"CreateFlag":         2,
		"CreateVariant":      2,
		"CreateSegment":      2,
		"CreateConstraint":   2,
		"CreateRule":         2,
		"CreateDistribution": 3,
		"CreateRollout":      2,
	}
	for name, n := range want {
		if got := c.count(name); got != n {
			t.Errorf("%s: got %d calls, want %d", name, got, n)
		}
	}

	c, err = hiddenImport(t, hiddenValidDoc, ext.WithNamespace("x"))
	if err != nil {
		t.Fatalf("import with namespace: %v", err)
	}
	if c.count("CreateFlag") != 2 || c.count("CreateRollout") != 2 {
		t.Errorf("import with namespace: calls %v", c.calls)
	}
}

func TestHiddenT1DryRunSameErrors(t *testing.T) {
	cases := []struct {
		name string
		doc  string
		opts []ext.ImportOpt
	}{
		{
			name: "unsupported version",
			doc:  "version: \"5.0\"\nflags:\n  - key: f\n    name: f\n",
		},
		{
			name: "namespace mismatch",
			doc:  "namespace: a\nflags:\n  - key: f\n    name: f\n",
			opts: []ext.ImportOpt{ext.WithNamespace("b")},
		},
		{
			name: "flag type in version 1.0",
			doc: `version: "1.0"
flags:
  - key: f
    name: f
    type: BOOLEAN_FLAG_TYPE
    enabled: true
`,
		},
		{
			name: "rollouts in version 1.0",
			doc: `version: "1.0"
flags:
  - key: f
    name: f
    enabled: true
    rollouts:
      - threshold:
          percentage: 50
          value: true
`,
		},
		{
			name: "rule segments in version 1.0",
			doc: `version: "1.0"
flags:
  - key: f
    name: f
    variants:
      - key: v
    rules:
      - segments: [s1, s2]
segments:
  - key: s1
    name: s1
    match_type: ALL_MATCH_TYPE
  - key: s2
    name: s2
    match_type: ALL_MATCH_TYPE
`,
		},
		{
			name: "rule with segment and segments",
			doc: `version: "1.2"
flags:
  - key: f
    name: f
    variants:
      - key: v
    rules:
      - segment: s1
        segments: [s1, s2]
segments:
  - key: s1
    name: s1
    match_type: ALL_MATCH_TYPE
  - key: s2
    name: s2
    match_type: ALL_MATCH_TYPE
`,
		},
		{
			name: "rollout with segment and threshold",
			doc: `version: "1.2"
flags:
  - key: f
    name: f
    type: BOOLEAN_FLAG_TYPE
    rollouts:
      - segment:
          key: s1
          value: true
        threshold:
          percentage: 50
          value: true
segments:
  - key: s1
    name: s1
    match_type: ALL_MATCH_TYPE
`,
		},
		{
			name: "distribution naming undefined variant",
			doc: `flags:
  - key: f
    name: f
    variants:
      - key: v
    rules:
      - segment: s1
        distributions:
          - variant: missing
            rollout: 100
segments:
  - key: s1
    name: s1
    match_type: ALL_MATCH_TYPE
`,
		},
		{
			name: "distribution naming a variant of another flag",
			doc: `flags:
  - key: f
    name: f
    variants:
      - key: v
  - key: g
    name: g
    rules:
      - segment: s1
        distributions:
          - variant: v
            rollout: 100
segments:
  - key: s1
    name: s1
    match_type: ALL_MATCH_TYPE
`,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, realErr := hiddenImport(t, tc.doc, tc.opts...)
			if realErr == nil {
				t.Fatalf("test setup: real import accepted the document")
			}
			c, err := hiddenImport(t, tc.doc, append([]ext.ImportOpt{ext.WithDryRun()}, tc.opts...)...)
			if err == nil {
				t.Fatalf("dry run accepted the document; real import fails with %q", realErr)
			}
			if err.Error() != realErr.Error() {
				t.Fatalf("dry run error %q, real import error %q", err, realErr)
			}
			if c.total() != 0 {
				t.Fatalf("dry run called the Creator: %v", c.calls)
			}
		})
	}
}
