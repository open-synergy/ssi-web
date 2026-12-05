# Delete Workspace Menu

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
2. Select one or more records to delete (check the checkbox).
3. Click **Action** > **Delete**.
4. Click **OK** to confirm.

## Post-Condition

- The selected records are permanently removed from the system.
- The menus they pointed to no longer appear as tiles on **My Workspace**.
