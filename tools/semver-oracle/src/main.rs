use std::io::BufRead;
// The oracle for src/semver.mts: Rust's `semver`, at the version wado-manifest
// locks, run as a black box. Each requirement read from stdin is printed with
// `ERR` or the versions in 0..3 × 0..4 × 0..4 it matches. Regenerate with
//   cargo run -q --manifest-path tools/semver-oracle/Cargo.toml \
//     < tools/semver-oracle/cases.txt > test/semver-oracle.tsv
fn main() {
    let mut versions = Vec::new();
    for a in 0..3u64 { for b in 0..4u64 { for c in 0..4u64 { versions.push(semver::Version::new(a, b, c)); } } }
    for line in std::io::stdin().lock().lines() {
        let line = line.unwrap();
        match semver::VersionReq::parse(&line) {
            Err(_) => println!("{line}\tERR"),
            Ok(req) => {
                let m: Vec<String> = versions.iter().filter(|v| req.matches(v)).map(|v| v.to_string()).collect();
                println!("{line}\t{}", m.join(" "));
            }
        }
    }
}
