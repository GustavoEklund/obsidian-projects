//! The data model. It mirrors `packages/core/src/types.ts` and `config.ts`, which stay the reference: field names, the
//! order of the enums and the defaults must not drift (the conformance corpus under `tests/fixtures` checks it).
use serde::{Deserialize, Serialize};

pub const PRIORITIES: [Priority; 5] =
    [Priority::Highest, Priority::High, Priority::Medium, Priority::Low, Priority::Lowest];
pub const CARD_TYPES: [CardType; 4] = [CardType::Task, CardType::Story, CardType::Bug, CardType::Epic];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Priority {
    Highest,
    High,
    Medium,
    Low,
    Lowest,
}

impl Priority {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Highest => "highest",
            Self::High => "high",
            Self::Medium => "medium",
            Self::Low => "low",
            Self::Lowest => "lowest",
        }
    }

    pub fn parse(text: &str) -> Option<Self> {
        PRIORITIES.into_iter().find(|p| p.as_str() == text)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CardType {
    Task,
    Story,
    Bug,
    Epic,
}

impl CardType {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Task => "task",
            Self::Story => "story",
            Self::Bug => "bug",
            Self::Epic => "epic",
        }
    }

    pub fn parse(text: &str) -> Option<Self> {
        CARD_TYPES.into_iter().find(|t| t.as_str() == text)
    }
}

/// Checklist progress counted from the description's `- [ ]` / `- [x]` items.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Checklist {
    pub done: u32,
    pub total: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Comment {
    /// Stable within the card; used to edit and delete.
    pub id: String,
    pub author: String,
    /// ISO timestamp. Empty when a hand-written comment has none.
    pub at: String,
    /// Markdown.
    pub text: String,
}

/// A card as read from a note. `body` is the description only; the comments section is parsed into `comments`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Card {
    pub key: String,
    /// Vault-relative path, forward slashes.
    pub path: String,
    pub title: String,
    /// Column id (see `BoardConfig::columns`).
    pub status: String,
    #[serde(rename = "type")]
    pub card_type: CardType,
    pub priority: Priority,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub assignee: Option<String>,
    pub labels: Vec<String>,
    /// `YYYY-MM-DD`
    #[serde(skip_serializing_if = "Option::is_none")]
    pub due: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub estimate: Option<f64>,
    /// Key of the parent card (usually an epic).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub parent: Option<String>,
    /// Fractional-index string; ascending order is top to bottom inside a column.
    pub rank: String,
    /// ISO timestamps.
    pub created: String,
    pub updated: String,
    /// Set while the card sits in a done column.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub resolved: Option<String>,
    pub body: String,
    pub checklist: Checklist,
    /// Oldest first.
    pub comments: Vec<Comment>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Column {
    /// Stable id stored in each card's `status`.
    pub id: String,
    /// Display name; free to rename.
    pub name: String,
    /// Cards here are "resolved".
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub done: bool,
    /// Work-in-progress limit; `None` or 0 means unlimited.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub wip: Option<u32>,
}

/// The geometric patterns a project can give its cards (the plugin draws them). Mirrors `PROJECT_PATTERNS`.
pub const PROJECT_PATTERNS: [&str; 10] =
    ["dots", "stripes", "grid", "waves", "triangles", "diamonds", "zigzag", "crosses", "circles", "hexagons"];

/// Suggested project colours. Mirrors `PROJECT_COLORS`.
pub const PROJECT_COLORS: [&str; 10] =
    ["#0072b2", "#e69f00", "#009e73", "#cc79a7", "#d55e00", "#56b4e9", "#8c6bb1", "#7a7a00", "#e41a1c", "#444444"];

/// A project of the board. Its key `prefix` is its identity: a card belongs to the project its key starts with
/// (`WEB-12` is a card of `WEB`), so the notes themselves never say which project they are in.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Project {
    /// Project key, unique on the board; cards are `PREFIX-1`, `PREFIX-2`, ...
    pub prefix: String,
    /// Display name (the key when nobody named it).
    pub name: String,
    /// An emoji that stands for the project.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub emoji: Option<String>,
    /// `#rrggbb` (lower case): tints the project's cards.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    /// One of [`PROJECT_PATTERNS`], drawn behind the project's cards.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pattern: Option<String>,
    /// Vault-relative folder that holds this project's cards, for a project that lives elsewhere than the board's
    /// default folder. Without it the project uses [`BoardConfig::folder`].
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub folder: Option<String>,
}

impl Project {
    /// A project known only by its key: the name is the key.
    pub fn named_by_key(prefix: &str) -> Self {
        Self { prefix: prefix.into(), name: prefix.into(), emoji: None, color: None, pattern: None, folder: None }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct BoardConfig {
    /// Vault-relative folder that holds the card notes of every project that has no folder of its own.
    pub folder: String,
    /// At least one. The first is the default project (what a bare card number means while it is the only one).
    pub projects: Vec<Project>,
    pub columns: Vec<Column>,
    /// Hide done cards resolved more than this many days ago (0 means never).
    #[serde(rename = "hideDoneAfterDays")]
    pub hide_done_after_days: u32,
    /// Who "I" am, for `me` filters.
    pub me: String,
    pub members: Vec<String>,
}

impl Default for BoardConfig {
    fn default() -> Self {
        let column = |id: &str, name: &str, done: bool| Column { id: id.into(), name: name.into(), done, wip: None };
        Self {
            folder: "Cards".into(),
            projects: vec![Project::named_by_key("OP")],
            columns: vec![
                column("todo", "To Do", false),
                column("doing", "In Progress", false),
                column("review", "Review", false),
                column("done", "Done", true),
            ],
            hide_done_after_days: 14,
            me: String::new(),
            members: Vec::new(),
        }
    }
}

/// Fields a caller may change. For the optional fields the outer `Option` says whether to touch the field and the inner
/// one is the new value, where `None` clears it (`null` in the TypeScript).
#[derive(Debug, Clone, Default, PartialEq)]
pub struct CardPatch {
    pub title: Option<String>,
    pub status: Option<String>,
    pub card_type: Option<CardType>,
    pub priority: Option<Priority>,
    pub assignee: Option<Option<String>>,
    pub labels: Option<Vec<String>>,
    pub due: Option<Option<String>>,
    pub estimate: Option<Option<f64>>,
    pub parent: Option<Option<String>>,
    pub rank: Option<String>,
    /// Replaces the description; the comments section is preserved.
    pub body: Option<String>,
}

/// What it takes to create a card.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct NewCardInput {
    pub title: String,
    pub status: Option<String>,
    pub card_type: Option<CardType>,
    pub priority: Option<Priority>,
    pub assignee: Option<String>,
    pub labels: Option<Vec<String>>,
    pub due: Option<String>,
    pub estimate: Option<f64>,
    pub parent: Option<String>,
    pub body: Option<String>,
    /// Project key or name. Optional only while the board has a single project.
    pub project: Option<String>,
    /// Explicit rank; defaults to the bottom of the target column.
    pub rank: Option<String>,
}

/// Where to drop a card inside a column. Neither means the bottom.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Placement {
    pub before: Option<String>,
    pub after: Option<String>,
}
