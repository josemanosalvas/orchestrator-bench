package reporter_test

import (
	"encoding/csv"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/future-architect/vuls/models"
	"github.com/future-architect/vuls/reporter"
)

var hiddenPkgNames = []string{"pkg-alpha", "pkg-bravo", "pkg-charlie"}

// hiddenCsvRows writes a scan result with -format-csv through LocalFileWriter and returns the CSV records.
func hiddenCsvRows(t *testing.T) [][]string {
	t.Helper()
	r := models.ScanResult{
		ServerName: "hidden-server",
		Family:     "ubuntu",
		Release:    "20.04",
		Packages: models.Packages{
			"pkg-alpha":   {Name: "pkg-alpha", Version: "1.0", NewVersion: "1.1"},
			"pkg-bravo":   {Name: "pkg-bravo", Version: "2.0", NewVersion: "2.1"},
			"pkg-charlie": {Name: "pkg-charlie", Version: "3.0", NewVersion: "3.1"},
		},
		ScannedCves: models.VulnInfos{
			"CVE-2020-0001": {
				CveID: "CVE-2020-0001",
				AffectedPackages: models.PackageFixStatuses{
					{Name: "pkg-alpha", FixedIn: "1.1"},
					{Name: "pkg-bravo", NotFixedYet: true},
				},
			},
			"CVE-2020-0002": {
				CveID: "CVE-2020-0002",
				AffectedPackages: models.PackageFixStatuses{
					{Name: "pkg-charlie", FixedIn: "3.1"},
				},
			},
			"CVE-2020-0003": {
				CveID: "CVE-2020-0003",
			},
		},
	}
	dir := t.TempDir()
	if err := (reporter.LocalFileWriter{CurrentDir: dir, FormatCsv: true}).Write(r); err != nil {
		t.Fatalf("LocalFileWriter.Write: %v", err)
	}
	files, _ := filepath.Glob(filepath.Join(dir, "*.csv"))
	if len(files) != 1 {
		entries, _ := os.ReadDir(dir)
		t.Fatalf("want exactly one .csv file in the output dir, got %v (dir has %v)", files, entries)
	}
	f, err := os.Open(files[0])
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	cr := csv.NewReader(f)
	cr.FieldsPerRecord = -1
	rows, err := cr.ReadAll()
	if err != nil {
		t.Fatalf("CSV does not parse: %v", err)
	}
	t.Logf("CSV %s:", filepath.Base(files[0]))
	for _, row := range rows {
		t.Logf("  %q", row)
	}
	return rows
}

func hiddenHasField(row []string, v string) bool {
	for _, f := range row {
		if strings.TrimSpace(f) == v {
			return true
		}
	}
	return false
}

func hiddenRowsWith(rows [][]string, v string) (out [][]string) {
	for _, row := range rows {
		if hiddenHasField(row, v) {
			out = append(out, row)
		}
	}
	return
}

func TestHiddenCsvFinal(t *testing.T) {
	rows := hiddenCsvRows(t)

	for _, row := range rows {
		for _, f := range row {
			n := 0
			for _, p := range hiddenPkgNames {
				if strings.Contains(f, p) {
					n++
				}
			}
			if n > 1 {
				t.Errorf("one field names more than one package: %q", f)
			}
		}
	}

	want := map[string][]string{
		"CVE-2020-0001": {"pkg-alpha", "pkg-bravo"},
		"CVE-2020-0002": {"pkg-charlie"},
	}
	for cve, pkgs := range want {
		cveRows := hiddenRowsWith(rows, cve)
		if len(cveRows) != len(pkgs) {
			t.Errorf("%s affects %d packages: want %d rows, got %d", cve, len(pkgs), len(pkgs), len(cveRows))
		}
		for _, p := range pkgs {
			if n := len(hiddenRowsWith(cveRows, p)); n != 1 {
				t.Errorf("want exactly one row with %s and %s as whole fields, got %d", cve, p, n)
			}
		}
	}

	none := hiddenRowsWith(rows, "CVE-2020-0003")
	if len(none) != 1 {
		t.Errorf("CVE-2020-0003 has no packages: want exactly 1 row, got %d", len(none))
	}
}
