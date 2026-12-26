package mcp

// noteToolAction declares whether each Hylo tool touches a vault note ("read",
// "write", or "" for none). TestEveryToolDeclaresItsNoteAccess enforces that
// every registered tool is listed here so native tool Locations stay complete.
var noteToolAction = map[string]string{
	"read": "read", "knowledge_read": "read", "editor_read": "read",
	"extract_outline": "read", "extract_section": "read", "extract_code": "read",
	"extract_link": "read", "extract_list": "read", "extract_segment": "read",
	"extract_tag": "read", "short_get": "read",

	"create": "write", "append": "write", "prepend": "write", "delete": "write",
	"knowledge_delete": "write", "editor_type": "write", "editor_rewrite": "write",
	"move": "write", "rename": "write",
	"short_create": "write", "short_update": "write", "short_delete": "write",

	"capabilities": "", "status": "", "list": "", "sample": "", "search": "", "resolve": "", "compile": "", "rename_status": "",
	"knowledge_list": "", "knowledge_search": "", "knowledge_list_indexes": "",
	"tag_list": "", "tag_count": "", "short_list": "", "image_upload": "",
	"bot_list": "", "bot_get": "", "bot_create": "", "bot_update": "", "bot_delete": "",
	"agenda_list": "", "agenda_add": "", "agenda_done": "",
	"apps_list": "", "apps_tools": "", "apps_call": "",
	"bot_chat": "", "activity": "", "screen_time": "",
	"trigger_add": "", "trigger_update": "", "trigger_delete": "", "trigger_run": "",
	"skills_list": "", "skills_catalog": "", "skills_add": "", "skills_enable": "", "skills_disable": "", "skills_remove": "",
}
