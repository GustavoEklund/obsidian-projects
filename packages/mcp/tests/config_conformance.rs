//! Every case the TypeScript core produced for `config.ts`, replayed against `config.rs`.
mod common;

use common::{assert_json_eq, fixture};
use oprojects_mcp::config::{
    card_folders, column_by_id, display_column, is_done_status, is_multi_project, is_valid_prefix, key_prefix,
    normalize_config, normalize_folder, project_folder, project_of, resolve_column, resolve_project, slugify_column_id,
};
use serde_json::{Value, json};

fn column_json(column: Option<&oprojects_mcp::types::Column>) -> Value {
    column.map_or(Value::Null, |c| serde_json::to_value(c).unwrap())
}

#[test]
fn replays_the_whole_corpus() {
    let corpus = fixture("config");
    let mut counts = std::collections::BTreeMap::<String, usize>::new();
    for case in &corpus.cases {
        let kind = case.id.split(':').next().unwrap().to_string();
        *counts.entry(kind.clone()).or_default() += 1;
        let got = match kind.as_str() {
            "prefix" => json!(is_valid_prefix(case.input.as_str().unwrap())),
            "slug" => json!(slugify_column_id(case.input.as_str().unwrap())),
            "folder" => json!(normalize_folder(case.input.as_str().unwrap())),
            "normalize" => serde_json::to_value(normalize_config(&case.input)).unwrap(),
            "helper" => {
                let op = case.id.split(':').nth(1).unwrap();
                let config = normalize_config(&case.input["raw"]);
                let needle = case.input["needle"].as_str().unwrap();
                match op {
                    "by-id" => column_json(column_by_id(&config, needle)),
                    "display" => column_json(Some(display_column(&config, needle))),
                    "is-done" => json!(is_done_status(&config, needle)),
                    "resolve" => column_json(resolve_column(&config, needle)),
                    other => panic!("unknown helper {other}"),
                }
            }
            "folders" => {
                let op = case.id.split(':').nth(1).unwrap();
                let config = normalize_config(&case.input["raw"]);
                match op {
                    "all" => json!(card_folders(&config)),
                    "of" => {
                        let prefix = case.input["prefix"].as_str().unwrap();
                        let project =
                            config.projects.iter().find(|p| p.prefix == prefix).expect("the corpus names a project");
                        json!(project_folder(&config, project))
                    }
                    other => panic!("unknown folders helper {other}"),
                }
            }
            "project" => {
                let op = case.id.split(':').nth(1).unwrap();
                let config = normalize_config(&case.input["raw"]);
                let key = case.input["key"].as_str().unwrap_or_default();
                let project = |p: Option<&oprojects_mcp::types::Project>| {
                    p.map_or(Value::Null, |p| serde_json::to_value(p).unwrap())
                };
                match op {
                    "multi" => json!(is_multi_project(&config)),
                    "prefix" => key_prefix(key).map_or(Value::Null, |p| json!(p)),
                    "of" => project(project_of(&config, key)),
                    "resolve" => project(resolve_project(&config, case.input["needle"].as_str().unwrap())),
                    other => panic!("unknown project helper {other}"),
                }
            }
            other => panic!("unknown kind of case: {other}"),
        };
        assert_json_eq(&case.id, &got, &case.expected);
    }
    for (kind, at_least) in [
        ("prefix", 100),
        ("slug", 100),
        ("folder", 100),
        ("normalize", 100),
        ("helper", 100),
        ("project", 50),
        ("folders", 50),
    ] {
        assert!(counts.get(kind).copied().unwrap_or(0) > at_least, "few {kind} cases: {counts:?}");
    }
}
