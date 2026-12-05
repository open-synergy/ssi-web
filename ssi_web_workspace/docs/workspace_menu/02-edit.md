# Edit Workspace Menu

> **Module:** `ssi_web_workspace`\
> **Model:** `workspace_menu`\
> **Menu:** Settings > Users & Companies > Workspace Menus\
> **Actor:** Administrator (Settings group)\
> **Requires:** `01-create`

## Pre-Condition

- **Record:** A workspace menu record exists.
- **Access:** The actor belongs to the **Administration / Settings** group
  (`base.group_system`).

## Flow

1. Open the **Settings > Users & Companies > Workspace Menus** menu.
2. Find and open the record to edit.
3. Change the required fields, for example the **Sequence**, or add and remove users on
   the **Users** tab and groups on the **Groups** tab.
4. Click **Save**.

## Post-Condition

- The record is updated with the new values.
- The **My Workspace** screen of the affected users shows the updated tiles.
