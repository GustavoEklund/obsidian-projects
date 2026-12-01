//! The tools on a board with projects: the `project` argument of `list_cards` and `create_card`, what `board_summary`
//! says about each project, and what the agent is told at the start.
mod common;

use std::sync::Arc;

use common::fake_board::{FakeBoard, card};
use oprojects_mcp::api::Board;
use oprojects_mcp::ops::{self, CreateCard, ListCards};
use oprojects_mcp::tools::{ServerOptions, instructions};
use oprojects_mcp::types::{BoardConfig, Card, Project};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};

fn args<T: DeserializeOwned>(value: Value) -> T {
    serde_json::from_value(value).unwrap()
}

fn website() -> Project {
    Project {
        name: "Website".into(),
        emoji: Some("🌐".into()),
        color: Some("#0072b2".into()),
        pattern: Some("dots".into()),
        ..Project::named_by_key("WEB")
    }
}

fn api() -> Project {
    Project { name: "Public API".into(), ..Project::named_by_key("API") }
}

fn config(projects: Vec<Project>) -> BoardConfig {
    let mut config = BoardConfig { me: "Ana".into(), projects, ..BoardConfig::default() };
    config.columns[1].wip = Some(2);
    config
}

fn of(prefix: &str, n: u32, status: &str, title: &str) -> Card {
    let mut c = card(n, status, title);
    c.key = format!("{prefix}-{n}");
    c.path = format!("Cards/{prefix}-{n}.md");
    c
}

fn two_projects() -> Arc<FakeBoard> {
    FakeBoard::with_config(
        vec![
            of("WEB", 1, "todo", "Landing page"),
            of("API", 1, "doing", "Rate limits"),
            of("WEB", 2, "doing", "Pricing"),
            of("API", 2, "done", "Pagination"),
        ],
        config(vec![website(), api()]),
    )
}

// --- list_cards ----------------------------------------------------------------------------------------------------

#[test]
fn list_cards_filters_by_project_key_or_name_and_one_value_may_replace_a_list() {
    let board = two_projects();
    let text = ops::list_cards(board.as_ref(), args(json!({ "project": "web" }))).unwrap();
    assert_eq!(text.lines().next(), Some("2 of 2 cards"));
    assert!(text.contains("WEB-1") && text.contains("WEB-2") && !text.contains("API-"), "{text}");

    let both = ops::list_cards(board.as_ref(), args(json!({ "project": ["Public API", "WEB"] }))).unwrap();
    assert_eq!(both.lines().next(), Some("4 of 4 cards"));
    assert_eq!(board.last_query.lock().unwrap().clone().unwrap().project, ["Public API", "WEB"]);
}

#[test]
fn list_cards_without_a_project_lists_every_project_and_an_empty_list_means_the_same() {
    let board = two_projects();
    assert_eq!(ops::list_cards(board.as_ref(), args(json!({}))).unwrap().lines().next(), Some("4 of 4 cards"));
    assert_eq!(
        ops::list_cards(board.as_ref(), args(json!({ "project": [] }))).unwrap().lines().next(),
        Some("4 of 4 cards")
    );
}

#[test]
fn an_unknown_project_is_an_error_that_lists_the_valid_ones() {
    let board = two_projects();
    let error = ops::list_cards(board.as_ref(), args(json!({ "project": "OPS" }))).unwrap_err().to_string();
    assert_eq!(error, "Unknown project \"OPS\" (valid: WEB, API)");
}

#[test]
fn the_project_filter_combines_with_the_others() {
    let board = two_projects();
    let text = ops::list_cards(board.as_ref(), args(json!({ "project": "API", "status": "done" }))).unwrap();
    assert!(text.starts_with("1 of 1 card") && text.contains("API-2"), "{text}");
}

// --- create_card ---------------------------------------------------------------------------------------------------

#[test]
fn create_card_puts_the_card_in_the_project_asked_for() {
    let board = two_projects();
    let text = ops::create_card(board.as_ref(), args(json!({ "title": "Footer", "project": "website" }))).unwrap();
    assert_eq!(text, r#"Created: WEB-3 [todo] medium task "Footer""#);
    let text = ops::create_card(board.as_ref(), args(json!({ "title": "Webhooks", "project": "API" }))).unwrap();
    assert_eq!(text, r#"Created: API-3 [todo] medium task "Webhooks""#);
    assert_eq!(board.last_new_card.lock().unwrap().clone().unwrap().project.as_deref(), Some("API"));
}

#[test]
fn create_card_says_which_project_when_the_board_has_several_and_none_is_given() {
    let board = two_projects();
    let error = ops::create_card(board.as_ref(), args(json!({ "title": "Orphan" }))).unwrap_err().to_string();
    assert_eq!(error, "Which project is the card for? Pass one of: WEB, API");
    assert_eq!(board.cards().len(), 4, "nothing was created");
}

#[test]
fn the_project_argument_is_documented_as_required_with_several_projects() {
    let schema = serde_json::to_value(rmcp::schemars::schema_for!(CreateCard)).unwrap();
    let text = schema["properties"]["project"]["description"].as_str().unwrap();
    assert!(text.contains("Required when the board has several projects"), "{text}");
    let list = serde_json::to_value(rmcp::schemars::schema_for!(ListCards)).unwrap();
    assert!(list["properties"]["project"]["description"].as_str().unwrap().contains("Keys or names"));
}

// --- board_summary -------------------------------------------------------------------------------------------------

#[test]
fn the_summary_of_a_board_with_one_project_is_the_one_it_always_was() {
    let board = FakeBoard::sample();
    let text = ops::board_summary(board.as_ref()).unwrap();
    assert!(text.starts_with("Board OP (folder Cards): 3 cards, 1 overdue, 2 unassigned. Me: Ana\n"), "{text}");
    assert!(!text.contains("Project"), "{text}");
}

#[test]
fn the_summary_of_a_board_with_one_named_project_says_its_name_and_emoji() {
    let board = FakeBoard::with_config(vec![of("WEB", 1, "todo", "Landing page")], config(vec![website()]));
    let text = ops::board_summary(board.as_ref()).unwrap();
    assert!(
        text.starts_with("Board WEB \"Website\" 🌐 (folder Cards): 1 card, 0 overdue, 1 unassigned. Me: Ana\n"),
        "{text}"
    );
}

#[test]
fn the_summary_of_a_board_with_several_projects_counts_each_one() {
    let board = two_projects();
    let text = ops::board_summary(board.as_ref()).unwrap();
    let expected = "\
Board WEB, API (folder Cards): 4 cards, 0 overdue, 4 unassigned. Me: Ana
Project WEB \"Website\" 🌐: 2 cards
Project API \"Public API\": 2 cards
todo \"To Do\": 1
doing \"In Progress\": 2, WIP limit 2
review \"Review\": 0
done \"Done\": 1 (done column)";
    assert_eq!(text, expected);
}

#[test]
fn the_summary_counts_the_cards_of_a_project_the_board_does_not_have_apart() {
    let mut cards = vec![of("WEB", 1, "todo", "Landing page"), of("LOST", 1, "todo", "Left over")];
    cards.push(of("API", 1, "todo", "Rate limits"));
    let board = FakeBoard::with_config(cards, config(vec![website(), api()]));
    let text = ops::board_summary(board.as_ref()).unwrap();
    assert!(text.contains("Project WEB \"Website\" 🌐: 1 card\n"), "{text}");
    assert!(text.contains("Project API \"Public API\": 1 card\n"), "{text}");
    assert!(text.contains("Other projects: 1 card\n"), "{text}");
}

#[test]
fn a_project_with_no_cards_shows_zero() {
    let board = FakeBoard::with_config(vec![of("WEB", 1, "todo", "Landing page")], config(vec![website(), api()]));
    let text = ops::board_summary(board.as_ref()).unwrap();
    assert!(text.contains("Project API \"Public API\": 0 cards\n"), "{text}");
}

// --- what the agent is told ----------------------------------------------------------------------------------------

#[test]
fn the_instructions_name_the_projects_and_tell_to_write_the_key() {
    let text = instructions(&config(vec![website(), api()]), false);
    assert!(text.contains("as a board of several projects: WEB \"Website\", API \"Public API\"."), "{text}");
    assert!(text.contains("always write the key, a bare 12 could be a card of any project"), "{text}");
    assert!(text.contains("create_card needs its project"), "{text}");
    let one = instructions(&config(vec![website()]), false);
    assert!(one.contains("Keys look like WEB-12 (a bare 12 works)."), "{one}");
}

#[test]
fn the_server_sends_those_instructions_as_it_starts() {
    use oprojects_mcp::tools::Projects;
    let board: Arc<dyn Board> = two_projects();
    let server = Projects::new(board, &ServerOptions { read_only: false, author: "Claude".into() });
    let tools = server.tools();
    let create = tools.iter().find(|t| t.name == "create_card").unwrap();
    assert!(create.input_schema["properties"].get("project").is_some());
    let list = tools.iter().find(|t| t.name == "list_cards").unwrap();
    assert_eq!(list.input_schema["properties"]["project"]["type"], "array");
}

#[test]
fn the_summary_says_where_a_project_keeps_its_cards_only_when_that_is_not_the_default_folder() {
    let own = Project { folder: Some("Repos/web/board".into()), ..website() };
    let same = Project { folder: Some("Cards".into()), ..api() };
    let board = FakeBoard::with_config(
        vec![of("WEB", 1, "todo", "Landing page"), of("API", 1, "todo", "Rate limits")],
        config(vec![own, same]),
    );
    let text = ops::board_summary(board.as_ref()).unwrap();
    assert!(text.starts_with("Board WEB, API (folder Cards): 2 cards"), "{text}");
    assert!(text.contains("Project WEB \"Website\" 🌐 (folder Repos/web/board): 1 card\n"), "{text}");
    assert!(text.contains("Project API \"Public API\": 1 card\n"), "{text}");
}

#[test]
fn a_board_of_one_project_with_its_own_folder_names_that_folder_in_the_heading() {
    let own = Project { folder: Some("Repos/web/board".into()), ..website() };
    let board = FakeBoard::with_config(vec![of("WEB", 1, "todo", "Landing page")], config(vec![own]));
    let text = ops::board_summary(board.as_ref()).unwrap();
    assert!(text.starts_with("Board WEB \"Website\" 🌐 (folder Repos/web/board): 1 card"), "{text}");
}
