# Edit Chatwoot Configuration

> **Module:** `ssi_web_chatwoot`\
> **Model:** `chatwoot_configuration`\
> **Menu:** Settings > Technical > Chatwoot Configuration\
> **Actor:** Administrator\
> **Requires:** `01-create`

## Pre-Condition

- **Record:** A Chatwoot configuration record exists.
- **Access:** User is in group _Chatwoot Configuration_ and can open the **Settings**
  app.
- **Config:** Developer mode is active, because the **Technical** menu is only shown in
  developer mode.

## Flow

1. Open the **Settings > Technical > Chatwoot Configuration** menu.
2. Find and open the record to edit.
3. Click the **Edit** button.
4. On the **Widget** tab, change the required fields, for example the **Launcher
   Title**.
5. Click **Save**.

## Post-Condition

- The record is updated with the new values.
- The support chat button uses the new settings after the page is reloaded.
