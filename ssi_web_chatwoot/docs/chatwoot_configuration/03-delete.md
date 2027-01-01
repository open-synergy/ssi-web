# Delete Chatwoot Configuration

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
2. Find and open the record to delete.
3. Click **Action** > **Delete**.
4. Click **OK** to confirm.

## Post-Condition

- The record is permanently removed from the system.
- A deleted active configuration no longer shows the support chat button after the page
  is reloaded.
