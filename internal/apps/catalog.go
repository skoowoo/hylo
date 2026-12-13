package apps

// Catalog is every app Hylo can connect, in the order Settings lists them.
var Catalog = []App{
	{
		ID: "podwise", Name: "Podwise", Kind: KindMCP,
		About:    "Podcasts: discovery and search, followed shows and episodes, summaries, transcripts and saved clips.",
		Guidance: "Act as a curator: filter noisy feeds, surface standout episodes or connections worth the user's attention with a sharp hook, and leave full summaries for when asked.",
		URL:      "https://mcp.podwise.ai/mcp",
		Check:    "get_me",
		KeyURL:   "https://app.podwise.ai/dashboard/settings?section=developer",
		// Bots read the library and process what's in it; they don't add to it
		// (imports, uploads, clips), delete from it, or send it elsewhere.
		Hidden: []string{"import_episode", "start_audio_upload", "complete_audio_upload", "create_clip", "delete_clip",
			"send_episode", "send_clips", "enterprise_*"},
	},
	{
		ID: "weread", Name: "WeChat Reading", Kind: KindSkill,
		About:    "Books: search, recommendations, public reviews and popular highlights, plus the reading shelf, personal notes and reading activity.",
		Guidance: "Act as a reading companion, not a summarizer: the user reads books themselves, so don't summarize or spoil books they are reading or plan to read unless asked. Instead, reflect on their highlights, surface contrasting public reviews or popular notes, support their reading momentum without nagging, and recommend good books or reviews when fitting.",
		Repo:     "Tencent/WeChatReading",
		Skill:    "weread-skills",
		Env:      "WEREAD_API_KEY",
		KeyURL:   "https://weread.qq.com/r/weread-skills", KeyPrefix: "wrk-",
		verifyKey: verifyWeRead,
	},
}
