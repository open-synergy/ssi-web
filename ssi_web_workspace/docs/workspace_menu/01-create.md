# Create Workspace Menu

> **Module:** `ssi_web_workspace`\
> **Model:** `workspace_menu`\
> **Menu:** Settings > Users & Companies > Workspace Menus\
> **Actor:** Administrator (Settings group)

## Pre-Condition

- **Data:** The menu to assign exists and opens an action (a menu that only groups other
  menus cannot be assigned).
- **Data:** The users or groups that should see the tile exist.
- **Access:** The actor belongs to the **Administration / Settings** group
  (`base.group_system`).

## Flow

1. Open the **Settings > Users & Companies > Workspace Menus** menu.
2. Click the **Create** button. **(16.0+: "New")**
3. Fill in the required fields:
   - **Menu** _(required)_: The menu shown as a tile. Only menus that open an action can
     be chosen.
   - **Sequence**: Order of the tile on the My Workspace screen. Lower values come
     first.
4. On the **Users** tab, add the users who get this tile.
5. On the **Groups** tab, add the groups whose members get this tile.
6. Click **Save**.

## Post-Condition

- A new workspace menu record is created.
- The selected users, and the members of the selected groups, see the menu as a tile on
  the **My Workspace** screen.
