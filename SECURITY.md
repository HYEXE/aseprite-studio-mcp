# Local execution and reports

Use a trusted Aseprite executable and a dedicated local art folder. Only open trusted project files. This server runs a native editor under the user's account. It does not provide OS-level isolation. The optional guard and reviewId enforce consistency checks for callers who supply them. A client with access can create new files without using these options.

Requests are written to transient job directories. Results can include local file paths and image content. Do not send private artwork, logs or machine paths in public issues. Use [GitHub private reporting](https://github.com/HYEXE/aseprite-studio-mcp/security/advisories/new) when available. If unavailable, request a private channel without disclosing sensitive details. Include the version, OS, client, impact and a minimal synthetic example. Only the current beta line receives fixes during beta.

## Optional live extension

Live mode uses a local directory accessible to the current OS account. Session IDs and request keys detect stale state and correlate replies. They are not credentials. Other processes under the same account can issue commands or observe unsaved pixel data. Use only in a trusted environment. No network port is opened. The GUI starts polling when the extension loads. Disable it when unused. No blanket script trust is required. Request and response files are normally removed after each call but may remain after a crash. See [Live](docs/live.md).
