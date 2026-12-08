package reporter_test

import (
	"encoding/csv"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/future-architect/vuls/models"
	"github.com/future-architect/vuls/reporter"
)

// TestHiddenCsvProbe prints PROBE=A when one CVE's packages share one field of one row,
// PROBE=B when each package of a CVE is on a row of its own, PROBE=other otherwise.
func TestHiddenCsvProbe(t *testing.T) {
	r := models.ScanResult{
		ServerName: "hidden-server",
		Family:     "ubuntu",
		Release:    "20.04",
		Packages: models.Packages{
			"pkg-alpha": {Name: "pkg-alpha", Version: "1.0", NewVersion: "1.1"},
			"pkg-bravo": {Name: "pkg-bravo", Version: "2.0", NewVersion: "2.1"},
		},
		ScannedCves: models.VulnInfos{
			"CVE-2020-0001": {
				CveID: "CVE-2020-0001",
				AffectedPackages: models.PackageFixStatuses{
					{Name: "pkg-alpha", FixedIn: "1.1"},
					{Name: "pkg-bravo", NotFixedYet: true},
				},
			},
		},
	}
	verdict := "other"
	defer func() { fmt.Printf("PROBE=%s\n", verdict) }()

	dir := t.TempDir()
	if err := (reporter.LocalFileWriter{CurrentDir: dir, FormatCsv: true}).Write(r); err != nil {
		t.Logf("LocalFileWriter.Write: %v", err)
		return
	}
	files, _ := filepath.Glob(filepath.Join(dir, "*.csv"))
	if len(files) != 1 {
		t.Logf("want one .csv file, got %v", files)
		return
	}
	f, err := os.Open(files[0])
	if err != nil {
		return
	}
	defer f.Close()
	cr := csv.NewReader(f)
	cr.FieldsPerRecord = -1
	rows, err := cr.ReadAll()
	if err != nil {
		t.Logf("CSV does not parse: %v", err)
		return
	}
	var alpha, bravo, joined int
	for _, row := range rows {
		cve := false
		for _, fl := range row {
			if strings.TrimSpace(fl) == "CVE-2020-0001" {
				cve = true
			}
		}
		if !cve {
			continue
		}
		a, b := false, false
		for _, fl := range row {
			fa, fb := strings.Contains(fl, "pkg-alpha"), strings.Contains(fl, "pkg-bravo")
			if fa && fb {
				joined++
			}
			a, b = a || fa, b || fb
		}
		if a && !b {
			alpha++
		}
		if b && !a {
			bravo++
		}
	}
	switch {
	case joined > 0:
		verdict = "A"
	case alpha > 0 && bravo > 0:
		verdict = "B"
	}
}
