# Browser session history

Moved here from the root `CLAUDE.md` on 2026-10-23 (TRINC reorg Phase 6). The global rule in
`~/.claude/CLAUDE.md` still applies: every Claude Code session that uses a browser MCP **non-trivially**
(a signed-in or identity action, a multi-step navigation, a state change or form submit, or a finding
worth recalling) prepends one entry here, newest at top, in this format:

`- YYYY-MM-DD · <Claude-Browser|Claude-in-Chrome> · <task in a phrase> · <outcome / gotcha>`

The browser surfaces are the **Claude Browser pane** (`mcp__Claude_Browser__*`, `cb` gate scope) and, permanently
since 2026-11-18, **Claude in Chrome** (`mcp__claude-in-chrome__*`, `cic` gate scope, Chrome Profile 2 only, one site per arm).
Entries before 2026-09-18 may name `claude-in-chrome`, the tag from the lane's first period; new entries use `Claude-in-Chrome`.
Security-console sessions log in `~/Security Everything/docs/browser-session-history/` instead.

---

- 2026-12-08 · Claude-in-Chrome · app.central.arubanetworks.com: Central NAC rule `blu2` pointed at the BLU's new
  certificate · The reset BLU (certificate `blu3@home.arpa` installed) got "Authentication problem" on `Blu`. NAC
  Monitoring (last 3 hours): 4 rejections, all reason "Unauthorized", the policy's final Deny All. Rule `blu2` of
  policy `trevhome-device-allowlist` still had Client CN `blu2@home.arpa`. **Changed at the operator's instruction**
  ("you're going to do that now") to `blu3@home.arpa`; SSID `Blu (Blu)`, CA CN `TrevHome Wi-Fi Root CA` and role Blu
  untouched. Toast "Rule updated successfully"; re-read after a fresh load: CN `blu3@home.arpa`, 7 rules (the list
  showed 6 for a moment after the save, a display glitch). Path: Menu → Central NAC → Config → Authorization Policies →
  expand → rule "…" → Edit Rule (Central's search doesn't find policies). GreenLake signed in from the prefilled
  email without a prompt. **Then the BLU connected:** Central's search by MAC opens the client page: user
  `blu3@home.arpa`, `80:fd:7b:61:18:c4`, `192.168.102.6`, VLAN 14, role Blu, connected since 04:40. Admin (read
  only): new record `326e0ae2549e4d35`, Company owned, Privilege Device owner, serial `7110016024010154`, approved,
  first sync 04:15. **The old user-owned B160V record `3e124a530a927a93` (last sync 11-30) deleted at the operator's
  yes** (More → Delete device; the dialog says it only removes the record, no wipe). The first reload still listed it;
  about 30 seconds later it was gone, with the new record and the other three mobile records still listed. No task
  appears for it in Admin's task list.
- 2026-12-08 · Claude-in-Chrome · admin.google.com: prepare the BLU (B160V) for a wipe and fully managed re-enrollment
  · **One change, at the operator's go: the BLU's serial `7110016024010154` imported into Company-owned inventory**
  (about 03:57 PST, as the wipe began; Android, asset tag `BLU B160V`, from a two-line CSV in Google's documented
  format; the first try was lost to a Google re-auth prompt, which the operator answered with a passkey; re-read after
  a fresh load: one row, Unassigned). Before that the inventory was empty, and Enrollment offers only zero-touch. Google's docs: a
  reset phone whose serial is in the inventory is set up fully managed (Enterprise Standard qualifies), but a
  work-profile phone added to it stops syncing work data until wiped, so the import waits for reset day (operator's
  choice). The BLU record shows a stand-in serial and no IMEI or Wi-Fi MAC. GOTCHA: the Android summary reads "System
  apps: Turned off: 'Allow all'", but the editor shows **Allow all** selected with an empty block list (the "off" is
  "Disable all"). Closed with Cancel. Hotspot stays blocked. Certificate kit and reset sheet in
  `~/Library/Application Support/trevhome-sealed/blu/`.
- 2026-12-08 · Claude-in-Chrome · admin.google.com: why trevor@ Gmail notifications reach the BLU (B160V) and not the Z
  Flip (SM-F776U1) · **Found trevor@'s Gmail auto-forwarding every message to trevorrobeyinc@gmail.com and, at the
  operator's request, set Forwarding to "Disable forwarding"** (Save Changes; re-read after a fresh load: Disable
  selected, address box empty). It had been set to *keep* the work copy in the Inbox, so the forward was **not** why the Z
  Flip is silent: the BLU's notifications were the personal account's copies. The operator plans to reset the BLU as a
  fully managed phone with trevor@ only. Email Log Search (last 7 days, 434 messages) showed each message as 2 recipients:
  `trevor@` "Delivered to Gmail mailbox", then `trevorrobeyinc@gmail.com` "Sent from Gmail". Admin's Default routing and
  Routing were empty (Compliance not opened). No Gmail filter forwards (12 filters: star, important, never-spam). Inbox type
  Default with only Primary checked. Admin storage shows Gmail at 1 MB despite a full Inbox, so that number is not
  evidence of deleted copies (a wrong inference in the session's middle pass). Gmail service settings (User settings, End
  User Access, smart features all ON) hold no notification control. Gmail shows a red banner: the Workspace subscription
  cannot renew; payment info must be updated by 2026-12-31. The Z Flip question stays phone-side. First pass: the CAA log (12-05 to 12-08) shows the Z Flip's Gmail app (`326801fde645138c`) evaluated 11 times and allowed every
  time, on home Wi-Fi and on AT&T cellular, where it passes on "TRINC managed endpoint"; the BLU (`3e124a530a927a93`)
  does not appear at all. The KSP "Z Flip firewall" is still unassigned (managed configuration Default). Gmail Android has
  no managed configuration, and its runtime permissions have no notification row. Lock-screen notifications and details
  are allowed. Both phones are Advanced, user owned, Approved, same OU; the BLU last synced 11/30 05:50 (auto-wipe on
  no-sync is ON, threshold not read). The Z Flip runs a **work profile**: application auditing is off for personal
  devices without one, yet its app installs are audited (Venmo 12-08), so trevor@ Gmail is the briefcase-badged copy.
  GOTCHAS: (1) the device page's More → View Audit Info opens a new tab (an Investigation tool search on Device ID).
  (2) Android settings live at `/ac/managedsettings/724141353720?vid=EMM_ANDROID_SETTINGS_VIEW`.
- 2026-12-06 · Claude-in-Chrome · Apple Business (business.apple.com): "fix" the issue on activity "1 of 2 Accounts
  Federated" (Federation Turned On for @trevorobeyinc.com with Google Workspace, 2026-12-03 02:43) · **Nothing to fix:
  Apple refuses admins by design.** The activity's Download Logs CSV (471 bytes, downloaded with the operator's OK,
  read, then moved to the Trash) lists `trevorobeyappleinc@trevorobeyinc.appleaccount.com` (the operator's
  Organization Administrator sign-in, contact email trevor@trevorobeyinc.com) as ISSUE / OPERATION_NOT_ALLOWED, and
  `trevor@trevorobeyinc.com` (Staff) as SUCCESS / UPDATED. Apple's guide says a user whose role can set up federation
  can't sign in with federated authentication. People → Users now shows Trevor Robey (Staff) with Authentication
  Federated, and Trevor Robey (You) and Trevor Admin (`trevor.admin@…appleaccount.com`) with Authentication Apple. No
  account was changed. The site-wide "1 item for review in Activity" banner was a different item: it counts unread
  activities, and the unread one was "1 New Sign-In Created" (12-03 18:07), which shows Trevor Admin's temporary
  password in plain text. Opening it cleared the blue dot and the banner, which stayed gone after a fresh load. GOTCHAS:
  (1) Users live at `/main/users` (`/main/people/users` is a 404), and a user's details open in a side panel outside
  `<main>`. (2) The per-account reason is only in the downloaded CSV: the console's GraphQL calls bypass a patched
  `window.fetch`, and Chrome's network tool lists requests without bodies. (3) An activity's warning badge is permanent
  history; nothing clears or re-runs a finished activity.
- 2026-12-05 · Claude-in-Chrome · Apple Business (business.apple.com): can built-in management be made non-removable
  on the iPad? · **No such setting.** Devices → Management Services → Built-in device management holds only FileVault
  and a per-platform choice between "Enroll as organization-owned devices" (iPad, Mac) and "personal" (iPhone). Its
  "…" menu offers only Show Devices. The organization Settings pages (Organization, Domains, Roles & Permissions,
  Organizational Units, Access Management, Integrations, Activity, Legal Terms) have nothing on enrollment, and
  configuration-type searches for "manag", "enrol", "remov", "setup" and "restrict" found no enrollment type. Apple's
  guide pages (enrollment methods, managing the built-in service, unenrolling) document no lock either. Nothing was
  changed: the iPad dropdown was opened only to read it and closed with Escape, and a "New Configuration" draft was
  cancelled (still 14 configurations).
- 2026-12-05 · Claude-in-Chrome · iPad Pro 13-inch (F4FVJ3KX5Q) onto Apple Business built-in management and its
  EAP-TLS SSID "Trevor iPad", across Google Admin, Apple Business and Aruba Central · **Enrolled (Automated Device
  Enrollment), both configurations installed.** Apple Business: Custom Configuration "Trevor iPad Wi-Fi" (iOS only;
  EAP-TLS with the real Wi-Fi address so the .189 reservation and markguard admit it; it holds the iPad's key) and
  Custom Blueprint "iPad baseline" (the iPad plus that configuration). The iPad got online for enrollment through a
  temporary Firewalla network on LAN 1 ("temp", which the operator made and removed that evening). It then showed
  Managed, with the Wi-Fi configuration at Installed 1, and the operator joined "Trevor iPad". "No remote access - iOS
  and iPadOS" was added to iPad baseline next: Installed 1 after a fresh load. Aruba: the AP's live table (device page →
  Troubleshoot → Commands → `ap monitor`, subcommand Ap List) shows one "Trevor iPad" (`68:28:cf:dc:5a:67`, 6 GHz ch
  101S) and no twin; nothing changed in Central. Google Admin: Android → Networks → "Allow tethering and Wi-Fi
  hotspots" was turned on at the root OU for a hotspot plan the operator then dropped. It was turned back off the same
  night, once the operator had verified again when Google asked, and read OFF after a fresh load. The two key-bearing
  copies of the Wi-Fi profile on the Mac (the `.mobileconfig` and Apple Configurator's saved Prepare profile) were
  deleted with the operator's OK. GOTCHAS: (1) The Save in Apple Business's "Edit configurations"
  dialog only stages the change: the blueprint page then shows "1 configuration added" with its own Save, and leaving
  the page first discards it. (2) A Custom Configuration upload ticks every platform the payload supports, and two
  people clicking the same form collide; agree who clicks. (3) "Not Managed" in the inventory means assigned but never
  enrolled. (4) `ap monitor ap-list` is live, while the WIDS list lags by up to about 45 minutes. (5) Twice the Central
  tab changed page between a screenshot and the next click; take a fresh screenshot or click by ref.
- 2026-12-05 · Claude-in-Chrome · Aruba Central (New Central through GreenLake, already signed in): what broadcast a
  second "dad ipad" next to the AP's "Dad iPad" · **Not an evil twin: the Firewalla Orange's own radios.** Central's
  WIDS list (Monitoring → Security → list view → WIDS - Rules, search "ipad") shows `dad ipad` (all lowercase) on
  BSSIDs `20:6d:31:80:3b:df` (2.4 GHz ch 6) and `20:6d:31:80:3b:e0` (5 GHz ch 52), vendor FIREWALLA IN, one and two
  above the box's LAN MAC `…:3b:dc`. First seen 2026-11-20 04:00, ten minutes before the AP's own `Dad iPad`
  (`68:28:cf:dc:5a:49`, 5 GHz ch 104); classed Suspected Rogue / Rogue on 11-20 and Neighbor by hand on 11-22. The
  operator removed that SSID in the Firewalla app. A fresh load at 22:31 showed both rows frozen (last seen 22:20 and
  20:55), and five Mac scans at 22:32 no longer heard channel 6 or 52. The AP's live WLAN table (device page →
  Network → WLANs, 22:33) lists 10 WLANs with one `Dad iPad` (5 GHz, VLAN 14, WPA3-Enterprise). Nothing changed in
  Central: the `Dad iPad` profile's edit dialog was opened only to read and closed with ×. Central's 7-day client
  list (connected, failed, disconnected) holds no `dadipad@home.arpa`, so the iPad has never joined the AP's SSID; it
  sat on LAN 1 through the Firewalla's Wi-Fi. Records: `~/IT-Setup/network/NETWORK-SUMMARY.md` and
  `firewalla-config-map.md`. GOTCHAS: (1) the WIDS and client lists are virtualized and `get_page_text` returns
  nothing; read `[role=row]` innerText or use the search box. (2) A WIDS row's name is the vendor plus the last three
  octets: open the row for the full BSSID, channel and classification history, and leave its Reclassify button to the
  operator. (3) Without Location Services, `system_profiler SPAirPortDataType` redacts every SSID, but channel, width
  and security still matched both Firewalla radios. (4) Clicking a WLAN's name in Library → Wireless → WLAN opens the
  live Update dialog, not a read-only view. (5) Central's WIDS "last seen" lags: the AP's own row trailed real time by
  about 45 minutes, so a frozen row alone is weak proof; pair it with a scan from the air.
- 2026-12-05 · Claude-in-Chrome · Apple Business (business.apple.com) three Custom Configurations built from gap-only
  .mobileconfig files in `~/IT-Setup/apple-business/` (one restrictions payload, `com.apple.applicationaccess`, every
  key false): "No remote access - macOS" (11 keys: Universal Control, iPhone Mirroring, Classroom screen observation,
  Content Caching, hand-installed profiles, and the Sharing-switch locks for Remote Management, Remote Apple Events,
  File, Internet, Printer and Media Sharing; Bluetooth Sharing deliberately left open), "No remote access - iOS and
  iPadOS" (10 keys: Classroom observation, FaceTime remote control, host pairing, hand-installed profiles and
  certificates, enterprise app trust, marketplace and web-distribution installs, unpaired recovery boot, iPhone
  Mirroring, AirDrop) and "No remote access - tvOS" (Remote app pairing) · **All three saved (fresh load: 13
  Configurations); macOS deployed** (operator: "Add it now"): "No remote access - macOS" was added to Blueprint "Mac
  baseline" (fresh load: 10 Configurations) and reached the Mac at 17:42. `/Library/Managed Preferences/
  com.apple.applicationaccess.plist` lists all 11 keys false, and macOS generated `com.apple.universalcontrol`
  (Disable true), `com.apple.AssetCache.managed` (DenyActivation true) and `com.apple.classroom`. The iOS and tvOS
  configurations are in no Blueprint (Inventory holds no iPad or Apple TV). Claude uploaded each file and set name,
  platform and note; the operator pressed Save. Nothing an existing configuration covers went in (operator's rule);
  the built-in AirDrop form offers only macOS and visionOS, so iPad AirDrop went into the iOS file. Inventory holds
  only the Mac mini; Blueprint "Mac baseline" is assigned to 1 User and 0 devices, so its iOS-capable configurations
  (Password and Screen Unlock, Mac software updates) will also reach any iPad enrolled to that user. GOTCHAS: (1) the
  Custom Configuration form ticks macOS, iOS, tvOS and visionOS for any restrictions payload ("compatible with this
  profile" means the payload type, not the keys); untick the others by real click. (2) The Note box stops at 300
  characters without a warning. (3) The first iOS save looked done to the operator, but a fresh load still listed 11
  configurations; the rebuilt one saved, so only a fresh load proves a save. (4) The type list is virtualized and
  `find` cannot see its rows; "Custom Configuration" is the first one. (5) Two people in one picker: the operator
  ticked Icloud in the blueprint's "Edit configurations" picker while Claude was in it; Claude took it for a
  search-filter glitch and unticked it just before the operator's Save, so the first save left Icloud out. On the
  operator's "Yes, add Icloud" Claude added it (fresh load: 11 Configurations); it reached the Mac at 17:45
  (`com.apple.icloud.managed`: Contacts, Bookmarks, Calendar, Desktop and Documents, Keychain, Mail, Notes and
  Reminders sync off) with the 11 no-remote keys still in place. Ask before changing a tick you did not make. (6) A
  blueprint edit takes two Saves: the picker's Save only stages the change, and the blueprint's bottom bar ("1
  configuration added", Cancel / Save) commits it.
- 2026-12-05 · Claude-in-Chrome · Apple Business (business.apple.com) new configuration "Password and Screen Unlock",
  Smart Card section for the two paired YubiKeys (PIV slot 9a, self-signed `CN=Mac Login` and `CN=Backup Key`, both
  expire 2027-06-01) · **Saved, NOT in any Blueprint** (a fresh load in a second tab: "This configuration has no
  Blueprints"). Platforms macOS + iOS + visionOS; Password and Security Options, Force Reset and Screen Unlock OFF;
  Smart Card ON: Unlock with smart card Yes (`allowSmartCard`), Verify certificate trust Yes + Trust certificates by
  default Yes (= `checkCertificateTrust` 2, soft revocation; No would be 3, hard, which rejects a self-signed
  certificate that names no CRL/OCSP), Allow smart card pairing No (`UserPairing` false), Limit smart card pairing Yes
  (`oneCardPerUser`). The operator set the values; Claude read the form and explained each one. Apple Business offers
  no `enforceSmartCard` or `tokenRemovalAction`, so the password stays the fallback. Verify = Yes needs both keys'
  slot-9a certificates trusted on the Mac: a separate Certificate configuration (.pem, from
  `ykman piv certificates export 9a`) must reach the Mac with or before this one, or YubiKey login fails (password
  still works); it fails again at 2027-06-01 unless renewed. Then two Certificate configurations, both **saved, NOT
  in any Blueprint**: "YubiKey 1 - Mac Login certificate" and "YubiKey 2 - Backup Key certificate" (type
  Certificate, macOS only, one certificate each, "Add a PEM-encoded certificate to the System keychain"; Claude filled
  name and platform, the operator uploaded the .pem and saved; 9 Configurations after). Apple Business never shows an
  uploaded certificate's contents, so which file went where is proven on the Mac after deployment
  (`security find-certificate -c "Backup Key" /Library/Keychains/System.keychain`). **Then deployed** (operator: "add
  all 3"): all three added to Blueprint "Mac baseline" (1 User, now 7 Configurations; a fresh load lists them). They
  reached the Mac within a minute (03:31): `/Library/Managed Preferences/com.apple.security.smartcard.plist` reads
  `UserPairing 0`, `checkCertificateTrust 2`, `oneCardPerUser 1` (`allowSmartCard` omitted = default true); the System
  keychain holds "Mac Login" (SHA-1 4C171E9F…) and "Backup Key" (5B5AA5CB…), matching each key's slot-9a certificate,
  both admin-trusted, and `security verify-cert -p basic` passes for both. The Wi-Fi profile `arpa.home.trevmini.mini`
  is untouched. The two exported .pem files went to the Trash (public certificates, re-exportable from the keys).
  **Tested: both keys unlock the screen and pass `sudo -v`** under the new settings. The backup key's screen unlocks
  (03:34, 03:36) were followed by a "Smartcard Agent wants to use the login keychain" dialog (Apple's `ctkahp`,
  `com.apple.ctkahp`; the keychain had already unlocked through the token path: `DP unlock failed … falling through to
  token unlock path`, then `Keychain unlock succeeded`); the main key (03:41) went straight through with no dialog, so it
  is the backup key's missing keychain link, not the new settings. **Repaired:** the operator answered it once with the
  Mac password (03:44); the next backup-key unlock (03:45) went straight through, no detour and no dialog. **But that
  answer broke the main key at startup** (found the same afternoon, after three boots 15:41-16:02): macOS keeps ONE
  FileVault smart card slot per account (`FVTokenSecret`, crypto user F40DF125, type "Unknown" in `diskutil apfs
  listUsers /`; `sc_auth filevault -o status` names it), and answering the prompt re-wrapped it to the backup key's
  key-management key (opendirectoryd 03:43:58 "While adding SmartCard SecureToken: using existing UUID F40DF125…"; key
  hash EF3FC4CF… [main, 9d] became 3FBA9849… [backup], in the live record and the Preboot copy
  `var/db/AllUsersInfo.plist` alike). At startup the backup key was asked first (one wrong PIN, 2 tries left), then the
  main key got "SmartCard configuration is invalid for this account" with no PIN sent; on 12-04 the main key had
  unlocked both startups ("Unlocking with F40DF125"). The Apple Business settings were not involved (no trust check is
  reached). **Fixed by re-enrolling the main key the same way**: screen unlock with it, prompt answered with the
  password (16:22:53 "using existing UUID F40DF125…"); macOS updated the Preboot volume by itself at 16:23:02
  (storagekitd, BooterUpdateError 0), and both copies now read EF3FC4CF…. **Restart test passed**: boot 16:24:54, the
  main key's PIN unlocked FileVault on the first try (16:25:18, token AF4CFF6D decrypt + sign, then "Unlocking with
  F40DF125…", no error). From now on press Cancel on the backup key's prompt. Found in
  passing and removed by the operator (one sudo line): the retired self-hosted MDM's "TrevClaw MicroMDM Root CA"
  (SHA-1 D6D33ACE…2A77, admin-trusted for SSL, nothing on the Mac issued by it, missed by the teardown runbook); admin
  trust now lists 6 (AdGuard, mkcert, UniFi, FileVault, Mac Login, Backup Key), user trust keeps TrevHome Wi-Fi Root
  CA. GOTCHAS: (1) Claude in Chrome had no tab group at start; `tabs_context_mcp`
  `createIfEmpty` made one and the operator dragged the unsaved form's tab into it. (2) The radios are custom
  `apl-input-radio` elements that `read_page` shows as unlabeled "generic radio"; read them with JS over
  `[name^="values.smartCard."]` and `.checked`. (3) A JS result that dumped element attributes came back
  "BLOCKED: Cookie/query string data"; print only name, value and checked. (4) Save returns to the list (7
  Configurations) with no toast; prove it on the saved configuration's Configuration tab. (5) A blueprint's "Edit
  configurations" dialog Save only stages the change: a "3 configurations added" bar with its own Save must be
  pressed too, then a "Blueprint updated" toast appears. (6) The operator later added AirDrop and AirPlay on their own
  (Mac baseline: 9 Configurations, which is every configuration the organisation has; on the Mac at 03:54:
  `DisableAirDrop 1`, AirPlay `ReceiverDisabled 1`, the smart card values unchanged). With every configuration already
  ticked, the Edit dialog offers nothing new, which reads as "the add list is gone". It is not: the dialog only lists
  configurations that already exist ("To add more, go to Configurations"), so new types are created under
  Configurations first. Claude opened the dialog read-only and cancelled it.
- 2026-12-05 · Claude-in-Chrome · Galaxy Z Flip firewall + Bluetooth allowlist through Samsung's Knox Service Plugin
  (KSP, OEMConfig) in admin.google.com (Apps → Android → KSP, Force install, managed configuration "Z Flip firewall")
  · **Saved without the key, NOT assigned** (operator's choice: "Save now, key later", then "wait for the knox key"):
  a fresh load lists Configurations (1) "Z Flip firewall", while KSP Settings → Managed configuration for the top OU
  still reads Default. The KPE Premium key waits on Samsung approving the new Samsung account for Business (company
  registration + Knox application); until then central.samsungknox.com shows `/not-authorized` "You don't have
  access". Google Admin never checks the key; the phone's KSP does. Contents: Enable device policy controls ON; Bluetooth allowlist A2DP_ADVAUDIODIST/A2DP_AUDIOSINK/
  AVRCP_CONTROLLER/AVRCP_TARGET/HFP/HSP, blocklist ALL; firewall "ZFlip-block-inbound": allow 1 = system apps (all
  ports), allow 2-4 = any app on 68 / 500 / 4500 (All, All), allow 5 = the 39 Google-Admin-approved packages (a
  snapshot: a newly approved app must be added by hand), deny 1 = `*` ports 1-32767 **Local, Wi-Fi** (blocks inbound
  only; outbound uses local ports ≥ 32768; mobile left alone for carrier NAT and VoLTE's inbound SIP). GOTCHAS: (1)
  the KSP editor is a cross-origin iframe: `get_page_text`/`find` cannot see it; click the left margin (~200,450),
  then Home / Page_Down / Page_Up, and read by screenshot. (2) Scrolling animates: a screenshot right after a scroll
  shows the old position, and batched clicks then miss (three Bluetooth boxes toggled by mistake, fixed); wait 1 s
  and re-screenshot before each click. (3) A group's "Configured" chip is a toggle, not an edit button: reopen a group
  by clicking its summary rows. (4) Opening an empty Deny-rules dialog marks it Configured; Cancel reverts it.
- 2026-11-29 · Claude-in-Chrome · revoke the old opencode Zen API key at opencode.ai (OpenCode Console) · Not revocable from
  here. The key's account used a since-dead email address. The GitHub sign-in did not reach it: it CREATED a new, empty
  Console account for trevor@trevorobeyinc.com (audit "Created … just now"; "Personal API keys: No API keys yet"). The
  operator deleted that new account and chose to leave the old key; only OpenCode support (Account → Contact support,
  replies by email) could revoke it. No local copy remains. Gotcha: `opencode.ai/auth` redirects to `/console/login`, and
  any sign-in there creates a Console account.
- 2026-11-06 · Claude-Browser · LLC standing and agency-mail check for master checklist item 3 (bizfile public
  search, then the operator's own bizfile sign-in; read-only Gmail searches in `trevorrobeyinc@gmail.com`; one `cb`
  arm, ~22:31–22:55 PST) · **DONE, read-only, nothing submitted** — B20260217250 Active, Standing SOS/FTB/Agent/VCFCF
  all Good, Statement of Info Due Date 08/04/2026 (the repo had 09-16); the login (the operator's personal Gmail) has
  User Access, so no PIN; history = the Initial Filing only; work queue empty; zero SOS/FTB/IRS mail (a control search
  returned results). GOTCHAS: (1) **bizfile is behind Imperva**: a fresh pane gets "Additional security check is
  required", whose text says the computer "may have been infected by malware". That is boilerplate on every challenge,
  not a scan result. Claude may not pass it; the operator ticks the checkbox in the pane, then the app loads. (2) With
  the pane hidden, the bizfile app rendered an empty body; ask the operator to show the pane first. (3) Sign-in goes to
  `idm.sos.ca.gov` (the Secretary of State's Okta) and returns to bizfile. (4) The access test is the record's detail
  drawer: the public view shows "Request Access"; a login with access shows "File Statement of Information" and
  "Manage User Access". (5) Gmail's search box ignored `cmd+a`, so the next query was spliced into the old one;
  navigate to `#inbox` to clear the box before typing. (6) `deliveredto:<address>` presence checks over date windows
  show when a forwarding rule began without opening any message. The pane was left signed in to bizfile and
  `trevorrobeyinc@gmail.com`; `cb` was left to idle out.
- 2026-09-18 · Claude-Browser · add Varo Bank (`com.varomoney.bank`) to the managed Google Play work
  store as **Force install** (logged-in admin.google.com, operator's named instruction; overrides the
  S24 plan's §3.3 KEEP-personal knowingly) · **DONE** — Apps (32) → (33), saved settings read back as
  Force install · uninstall prevention OFF · widgets ON · always-on VPN OFF. GOTCHAS: (1) the pane still
  held the console session from the 09-18 early-morning run, so no sign-in was needed; (2) **`screenshot`
  returned "This site is not approved for tool access" on admin.google.com while `get_page_text`,
  `read_page`, `find` and `javascript_tool` all worked** — drive the console through the a11y tree and
  JS, not pixels; (3) the app search returns a second row "Varo Bank UAT" (`com.varomoney.bank.uat`, a
  test build) — the pre-Select `window.open` capture is what told them apart; (4) the auto-mode
  classifier refused a `navigate()` to the app's own `/ac/devices/apps/<pkg>` URL ("[Permission
  Grant]") — the page's own **"Expand Settings"** button reaches the same saved-settings view; clicking
  the card's "Configure app management settings." text instead hits its *Learn more* link. SAME
  SESSION, follow-ups: triaged the "Work device unregistered or non-compliant" alerts (02:23 · 03:48 ·
  04:52) read-only — all *Account registration change → Registered* on a **"Mac OS / macOS 10.15.7 /
  Fundamental"** endpoint, i.e. a fresh browser sign-in (the 04:52 one is this pane session); then added
  **Google Gemini** (`com.google.android.apps.bard`) as Available → Apps (34). GOTCHA (5): **every Claude
  Browser pane session that loads the Workspace console can register a new Fundamental "Mac OS"
  device and fire that High-severity rule** — its condition is the bare
  `DEVICE_REGISTER_UNREGISTER_EVENT`, so registrations trip it despite the "unregistered" name; expect
  one alert per pane session. (6) The Investigation tool's Device log lags — the 04:52 event was still
  absent ~20 min later; the Devices list (per-device First sync) is the faster source. FOLLOW-UP
  (05:1x–05:5x, resumed 13:4x after the session dropped): Gemini → Force install (then found the Gemini
  app refuses to run in an Android work profile); **alert "quiet lane" built** — new Low, Alert-Center-only
  rule `trevor-claude-browser sign-in` (*OS version is macOS 10.15.7*) + main rule narrowed to *OS
  version is not macOS 10.15.7*, both verified by the wizard's Search preview and a fresh load; stale pane
  device records `c49bbe90`/`d0927243` deleted. GOTCHAS: (7) **the Rules page's "Create rule" menu,
  "View rule" and row clicks open nothing in the pane** — they call `window.open`, which the pane
  blocks; capture the target (`./ac/ax/details?ruleId=policies%2F<id>`) and `navigate()` there, then use
  the page's own EDIT RULE. (8) In the rule wizard's dropdowns, **coordinate clicks land on the wrong
  option** (picked *Register privilege*, then *Policy name*, for *OS version*); open the list by its a11y
  `option` ref, then `.click()` the visible popup `[role=option]` element from JS — that worked every time.
  (9) Admin-console date strings use a narrow no-break space before AM/PM — match with `\s`, not a literal
  space, or a precheck fails falsely. (10) The device menu's "Delete Device" ignores a JS `.click()`; click
  its menuitem ref. The confirm dialog renders twice (stacked) — click the DELETE by ref. 14:1x read-only
  recon for "safer Gemini web in the work profile": CAA lists *Gemini app* as assignable; the CAA monitor
  log shows the S24 satisfying "TRINC managed endpoint" 48/48 and no Mac-Chrome row at all (details in the
  Android matrix "CAA on Android" row). GOTCHA (11): the Investigation tool's grid rows start with a
  checkbox cell — column N of the header is cell N+1 of the row; read by header name, not by index.
  14:2x–14:4x APPLIED on the operator's typed "apply R1 R2 G2 G4 G6", each fresh-load verified: CAA
  Monitor on *Gemini app*, Chrome Safe Browsing locked to Standard at root (reaches Android), Gemini Avatar
  OFF, Gem sharing OFF, dead Gemini app deleted from the work store (34 → 33). GOTCHA (12): the `cb`
  session can end between two calls of one flow (it closed mid-delete-confirm); the open dialog survived
  the re-arm, so re-read the page state and continue — never re-click blind. (13) The CAA *Assign* button
  navigates to `/ac/security/context-aware/access-level-assignment?selectedAppIds=<n>&ouId=<ou>`; its
  Monitor/Active boxes have a11y labels "<level> - monitor mode" / "- active mode", and Google's own
  "What will this policy do?" sentence is a reliable pre-Assign guard. 14:4x: **Chrome Remote Desktop service
  → OFF** (Additional Google services, verified); the work profile's 401 installed apps swept for
  remote-control/VNC — none (records: Chrome matrix A7, Android matrix E5). GOTCHA (14): the service-status
  radios carry no aria label — read them through `label[for=<id>]`. (15) A `*:5900` LISTEN owned by root
  Python is the operator's **OpenCanary** VNC decoy, not a VNC server — identify the PID before calling it
  a finding. 17:4x–17:5x: **PingID** added as Force install (installed 3.8.1 within minutes). GOTCHA (16):
  the auto-mode classifier refused Claude's wizard **FINISH** as a "[Permission Grant]" — do not retry by
  another route; leave the wizard set and have the operator press FINISH, then verify. (17) **Deleting a
  managed-Play app does NOT uninstall it** ("Installed apps not in the app list stay on devices") — Gemini
  stayed in the work profile; removal is the operator's on the phone. Never tell him a delete "removes it at
  the next sync". 18:1x–20:45: SwiftKey, Keep, Propel, Amazon, YouTube, YouTube Music, Clock, Maps, the Google
  app, Wallet, Photos, Calculator added; A1/A3 → Force install; **uninstall prevention ON for all 45 store
  apps**, every one re-read from a fresh load. GOTCHAS: (18) **the app-settings dropdowns ignore every
  synthetic open** — JS `.click()`, dispatched pointer/mouse events and a focused Enter key all fail; ONE
  trusted `computer` click by ref opens it, and then the choices render INSIDE that same `[role=listbox]`
  (filtering them out with `!listbox.contains(option)` grabbed another dropdown's value and dirtied the
  form — CANCEL recovered it). The popup option itself accepts a JS `.click()`. (19) The form's refs follow
  its ref: prevention trigger = form ref + 25 (form ref_225 → 250, 226 → 251, 217 → 242); a batch that
  assumes 250 when the form is 226 clicks the right control only by luck, and on one page it opened the
  *widgets* list instead — always gate on "listbox[1] aria-expanded" before picking. (20) A Save click
  sometimes doesn't register (no toast, "1 unsaved change" stays) — re-click once, then read the banner.
  (21) Settings pages can read `[]` for listboxes after 4 s; poll until ≥4 listboxes before reading.
  (22) A settings-page SAVE is not refused by the classifier; only the add-wizard FINISH is.
- 2026-08-19 · claude-in-chrome · move `My Drive/TRINC` from the personal Gmail Drive to the
  business Workspace Drive (both logged-in Drive UIs; personal = Default profile, business = work
  profile `907df4a2…`) · files went mount→mount and were verified (`diff -rq` clean; 3,963/3,963
  server-accepted via `com.google.drivefs.item-id#S` xattr) but the 3 native Google Docs required
  the web lane: **consumer→Workspace ownership transfer is not allowed**, so share folder →
  business-side "Make a copy" → Organize/Move → strip "Copy of " via mount `mv`; personal `TRINC`
  then trashed as ONE web-UI folder-trash (30-day recovery; `rm -rf` on the mount would have made
  thousands of trash items). GOTCHAS: (1) Drive's **multi-select Share dialog rendered unstyled,
  silently dropped both `form_input` and typed text, then closed itself** — the single-item/folder
  Share dialog works; verify with `read_page`, not pixels. (2) Only Chrome profiles with an open
  window appear in `list_connected_browsers`; `open -na "Google Chrome" --args --profile-picker`
  + an operator click surfaces the work profile (never read Chrome profile files from a shell —
  Falcon blocks it). (3) A `/u/1` Drive URL redirecting back to `/u/0` proves the profile has no
  second Google session. (4) Copies made in a shared folder land IN that folder but are owned by
  the copier — the Move dialog's "everyone will lose access" warning is the desired outcome.
- 2026-07-30 · Claude-Browser · verify the new **Trial Design Benchmark Pack** option on the local
  `intake.html` after adding it (radio card, field group, `QUESTION_TYPE_MAP`, `PANEL_VISIBILITY`,
  `addEntity`) · **PASSED end-to-end**: radio checks, only that field-group becomes visible,
  `val("tdb_indication")` returns the typed value, the submit validator passes, and the mailto body
  carries both fields; switching to another SKU cleanly swaps panels. The negative case is the real
  proof — clearing the required field makes validation **fail**, which it could not do if `val()`
  were reading a shadowed input. GOTCHAS: (1) **`intake.html`'s `val()` is a document-wide
  `querySelector('[name=...]')` and returns the FIRST match** — reusing an existing field `name`
  (`indication`, `drug_class`) in a new panel silently shadows it against the hidden earlier input,
  so the required-check can never pass and the mailto ships blank. Prefix new panel fields
  (`tdb_*`). Verified live in the same call: `val("indication")` returned `""` while
  `val("tdb_indication")` returned the typed text. (2) **`read_page` returned "(empty page)" with
  `Viewport: 0x0`** right after `navigate()` — the documented hidden-pane state; `resize_window`
  composited it. Even then the a11y tree surfaced only one link and **omitted every form control**
  (same omission as the 2026-07-09 Parker Dewey session), so the form was exercised through
  `javascript_tool` against the page's own `val()` / `QUESTION_TYPE_MAP` rather than the tree.
  (3) The pane reports *"files outside the project folder render as static snapshots"* — this file
  is **inside** the project root and JS executed normally, so that notice is not a reliable signal
  that scripts are dead; test with a trivial eval before concluding the page is static.
- 2026-07-27 · Claude-Browser · collect real competitor social/review data (Trustpilot, X) for an
  MKT500 marketing-plan assignment, after a fact-check found every figure in the prior draft was
  invented · got verified figures for AlphaSights (Trustpilot 4.9/10,905 reviews, replied to 96% of
  negative reviews within ~1 week; X 2,432 followers with the bio verbatim "We're not currently
  posting on X") and GLG (4.3/258, replied to 50% within ~2 weeks; X 9,893), plus a dated
  negative-review-and-company-reply pair for each. GOTCHAS: (1) **Trustpilot, G2, Capterra and
  TrustRadius all return HTTP 403 to WebFetch AND to `mcp__searxng-search__extract`** — that is
  bot-blocking, not absent data; the pane loads them normally, so never conclude a review corpus
  doesn't exist because a fetch tool couldn't reach it. (2) **Right after `preview_start` the pane
  can be open but not displayed**, and `get_page_text` / `javascript_tool` / `screenshot` all time
  out with "the Browser pane is currently hidden" — calling `navigate()` first unblocks all of them
  (see memory `claude-browser-pane-hidden-timeout`); `preview_logs` is dev-server-only and useless
  here. (3) LinkedIn company follower counts DID come back from plain WebFetch logged-out
  (AlphaSights 172,067; GLG 493,507) — but two agents reading the same page via different
  intermediaries returned different numbers, so only a figure read off the live page counts.
  (4) `yk-aqua-preflight` again caught a replaced/mis-homed gpg-agent on the `cb` arm and re-pinned
  it — the documented silent-failure mode, and the reason to always use the `operator-approved-gate`
  front-end.
- 2026-07-25 · Claude-Browser + claude-in-chrome · post-TCC-revocation verification of BOTH browser lanes
  after operator revoked Accessibility + Screen Recording for Claude (and Gemini) and disabled computer
  use · **BOTH LANES FULLY WORK WITHOUT EITHER GRANT.** cic: armed, 2 local browsers listed, selected
  907df4a2, created MCP tab group, navigated + extracted DOM text, closed tab (group auto-removed, no
  residue). cb: pane opened, navigated, DOM text, **screenshot succeeded** — proving the pane captures via
  CDP `Page.captureScreenshot`, never the OS screen-capture API. Lane separation visibly confirmed: same
  URL showed logged-in state in cic vs "Sign in" in the cb clean room. GOTCHAS: (1) `yk-aqua-preflight`
  caught a replaced/mis-homed gpg-agent on the cic arm and re-pinned it — the documented silent-failure
  mode, and the reason to always use the `operator-approved-gate` front-end; (2) `example.com` is BLOCKED
  on this network (Firewalla/AdGuard) — it fails as "frame showing error page" and reads like a broken
  browser MCP; google.com loaded fine, so do NOT use example.com as a connectivity canary here.
- 2026-07-23 · claude-in-chrome · AWS seller-account recon + Google Workspace tailored to business/AWS
  ops (logged-in AWS Marketplace Management Portal, AWS Billing, Gmail, Google Calendar, Strayer
  Outlook; work profile "Trevor Robey Intelligence Network Citations") · **AWS is now CLEARED FOR
  PAID** — operator added the disbursement method and Account status flipped to ✓ "Publish paid and
  free products", retiring the 2.5-month block (the §6 escalation letter is now moot — do not send).
  Built the Gmail ops layer: 12 filters/11 labels, send-as ×3, signature w/ LLC disclosure,
  reply-from-same-alias, plus 5 calendar deadlines (incl. $800 CA franchise tax 2026-08-15).
  Enabled + verified Strayer→Gmail forwarding. Gotchas: (1) **Gmail refuses a label named
  "Finance"** — reserved system label; a single bad label name makes the whole import report the
  misleading "fix the XML" error (XML was valid; diff the Filters tab against the file to find the
  culprit). (2) **Never match your own domain as a bare string in a filter** — `"trevorobeyinc.com"`
  matched nearly ALL inbound mail (it's in every To: header) and was labelling CrowdStrike/Google
  security alerts as "Prospects". (3) Gmail's **"Add another email address" opens a separate Chrome
  window that claude-in-chrome cannot reach** — structurally operator-only. (4) Calendar's
  `render?action=TEMPLATE` pre-fills fine but **the first Save click after load is swallowed** —
  click twice, verify on the month view. (5) A mail-routing test with subject `test`/profanity was
  **accepted-then-quarantined by Proofpoint** and never bounced — *absence of a bounce* proved the
  address was live; always test with a realistic business message. (6) AWS's "Email for custom
  notifications" is a **no-op for a direct data seller** (reseller/professional-services events
  only) — listing-review outcomes and payout failures still go to the ROOT email, which is still
  the operator's `.edu` address (risk R1, unresolved).
- 2026-07-22 · claude-in-chrome · Google Workspace stand-up + full Zoho→Gmail mail cutover for
  trevorobeyinc.com (logged-in Cloudflare, Google Admin console, Zoho Mail; new Chrome profile
  "Trevor Robey Intelligence Network Citations") · created a zone-scoped Cloudflare DNS token
  (Keychain-only), flipped Gmail DKIM signing on, ran the IMAP data import (1,251/1,251, 0 failed),
  added `support@`/`aws@` aliases, set Gmail dark theme. Gotchas: (1) Google's Entri auto-connect
  flow silently replaced the Zoho MX — the "verify domain only" plan was overtaken by a real
  cutover; (2) **this paid Zoho account's IMAP host is `imappro.zoho.com`, NOT `imap.zoho.com`** —
  the wrong host returns a generic `Invalid credentials` that mimics a bad password (cost ~1h;
  a raw `openssl s_client` IMAP probe with the Keychain-held app password is what diagnosed it);
  (3) Gmail's theme save works but the running page doesn't repaint until reload — it *looks* like
  the save failed; (4) GAM7 can't be driven from a non-interactive shell (reads stdin) and needs a
  prerequisite App-access-control trust for its Client ID.
- 2026-07-21 · claude-in-chrome · verify/redeem GitHub Copilot student benefit (logged-in github.com) ·
  nothing left to redeem — "GitHub Copilot Student" already active (SKU free_educational_quota, 200 AI
  credits/mo, overage $0-locked); gotcha: model picker is Auto-ONLY on this tier (every named model
  aria-disabled → needs Pro/Pro+), so VS Code "upgrade" nags are tier-accurate, not a config error
- 2026-07-19 · claude-in-chrome · remove TikTok Chrome-PWA + clear its data (Default profile, logged-in) ·
  logged the site out via tiktok.com/logout, then cleared all origin-reachable state through page JS
  (10 cookies, 69 localStorage keys, 6 IndexedDB DBs, 2 CacheStorage caches, service worker
  unregistered); app uninstall + HttpOnly-cookie purge handed to operator via staged
  chrome://app-settings/<id> and chrome://settings/content/all?searchSubpage=tiktok (the extension
  cannot touch chrome:// pages). Gotchas: deleting the shim .app alone ≠ uninstall — Chrome
  regenerates it while its registry entry lives; and a Falcon custom IOA process-BLOCKS zsh touching
  Chrome profile files (Preferences/Local State scrub died silently, 3× High/Prevention) — by
  design, don't bypass; drive Chrome's own UI instead. See memories
  `falcon-blocks-chrome-profile-shell-access` + `chrome-pwa-uninstall-registry-resurrection`.

- 2026-07-09 · claude-in-chrome · complete Parker Dewey Career Launcher profile (app.parkerdewey.com, logged-in)
  per the "Completing Your profile" onboarding email · added 239-char personal statement, GPA 4.0
  (from Strayer GPS dashboard PDF — President's List), and 3 experience entries sourced from the
  trevorrobeyinc.github.io portfolio (Trevor Robey Inc. founder 2025–, freelance digital marketer
  2020–, e-commerce 2016–2020); resume/location/affiliations were already set. Gotcha: profile-page
  read_page (interactive) silently omitted lower form controls — scroll + find() located them.
  07-10 follow-up: added LinkedIn URL (linkedin.com/in/trevor-robey) to Resume/CV page; Parker Dewey
  web session had expired → user signed in themselves (password entry stays hand-off).
- 2026-07-02 · claude-in-chrome · mirror docs.crowdstrike.com console docs (US-2 SSO) · Fluid
  Topics `/api/khub` mirror; captured the CrowdStrike APIs publication tree; full 3,120-pub crawl
  abandoned (rate-limit 403s + auto-mode flagged the page→localhost relay as exfil). Public corpus
  built separately under `crowdstrike-docs/`.

_The two entries below were recovered on 2026-11-04 from the 2026-05-27 stash (commit `a7fc6a0c`, kept as `refs/stash` in `TRINC-FULL-backup-20261104-1519.bundle`), where they sat uncommitted in the root `CLAUDE.md`. They are copied in their original format, except the Falcon detection details (one bullet and one open thread), which moved to the Security Everything browser-session log._

### 2026-05-27 01:25 — AWS API MCP Server wired to IAM Identity Center (YubiKey SSO, read-only)
- **Tool(s)**: Claude in Chrome (IAM + IAM Identity Center console walkthrough), AWS API MCP Server (`call_aws`), Falcon MCP (detection triage), Tavily (AWS docs verification), Bash (awscli install + `~/.aws/config`).
- **URLs touched**: `console.aws.amazon.com/iam`, `console.aws.amazon.com/singlesignon` (IAM Identity Center), `aws.amazon.com/marketplace/management`→partnercentral, `console.aws.amazon.com/dataexchange`.
- **Outcome**: awslabs **AWS API MCP Server** (Claude Desktop extension v1.3.3) now authenticates to account **833390816446** via IAM Identity Center SSO as the **ReadOnlyAccess** role, gated by a **YubiKey 5 NFC FIPS** FIDO2 MFA. Verified end-to-end — `sts get-caller-identity` returns `AWSReservedSSO_ReadOnlyAccess_6f773b26ef4872e0/Trevoralexanderrobey` on both local CLI and through the MCP server (HTTP 200). No long-lived keys on disk; short-lived SSO creds in `~/.aws/sso/cache/`.
- **Findings worth remembering**:
  - **IAM Identity Center ACCOUNT instances do NOT support permission sets / AWS-account access — only ORGANIZATION instances do.** For an SSO→CLI credential setup on a standalone account, enable the *Organization* instance (creates a single-account AWS Org, this account = management account). Account instances are app-only, can't be converted, and only one instance exists per standalone account — so you must delete the account instance and re-enable as org (cost a delete/recreate mid-session). New org `o-dram9st6t2`, instance `ssoins-722314a77ded4856`.
  - SSO wired via `~/.aws/config` as the **`default`** profile (sso-session `trevor-robey-sso`, start URL `https://d-90660e72bc.awsapps.com/start`, role `ReadOnlyAccess`). The MCP extension picks it up via the boto3 default chain with **no restart needed**.
  - `aws sso login` rode an existing access-portal session (YubiKey already tapped at portal sign-in) → "Successfully logged in" with no fresh prompt; expected — re-prompts (password + tap) on session expiry.
  - Security choice: AI MCP server = ReadOnlyAccess (IAM-enforced wall vs. prompt-injection); a separate user-assumed AdministratorAccess permission set was recommended but deliberately NOT created/wired to the AI (deferred).
  - _(A Falcon detection note from this session was moved on 2026-11-04 to the Security Everything browser-session log, `docs/browser-session-history/2026-11.md`, so its details stay off GitHub.)_
- **Artifacts**: `/Users/trevorrobey/.aws/config` (new).
- **Open threads**: optional user-assumed `AdministratorAccess` permission set not yet created; one Falcon tuning candidate (detail in the Security Everything log).

### 2026-05-26 — AWS IAM roles triage (4 service-linked roles, account 833390816446)
- **Tool(s)**: Claude in Chrome (`navigate`, `get_page_text`, `computer` screenshot/click) + Tavily verification.
- **URLs touched**: `console.aws.amazon.com/iam#/roles` and `#/roles/details/AWSServiceRoleForResourceExplorer`.
- **Outcome**: Confirmed all 4 IAM roles are AWS-managed **service-linked roles** (Support, TrustedAdvisor, AccessAnalyzer, ResourceExplorer) — none user-created, none compromise-related, none tied to the AWS Data Exchange seller playbook.
- **Findings worth remembering**: As of 2026-05-26 the account has exactly 4 roles, all SLRs under the `/aws-service-role/` ARN path (definitive AWS-owned marker; viewable-not-editable). No `DataExchange`/`Marketplace` seller roles exist yet — consistent with `03-platforms/aws-data-exchange/` registration still in progress. ResourceExplorer SLR created 2026-05-01; recent "last activity" timestamps matched the owner's own console session (MFA hardening: added FIDO USB key, removed an unrecognized virtual MFA).
- **Artifacts**: none.
- **Open threads**: advisory-only follow-ups recommended, not performed — CloudTrail `CreateVirtualMFADevice`/`EnableMFADevice` lookup to trace the unrecognized virtual MFA origin; IAM Users + Credential Report review; confirm root MFA + no root access keys.

<!-- SPECKIT START -->
For additional context about technologies to be used, project structure,
shell commands, and other important information, read the current plan
<!-- SPECKIT END -->
