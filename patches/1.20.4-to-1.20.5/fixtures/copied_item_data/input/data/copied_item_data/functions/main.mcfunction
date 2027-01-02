data modify storage copied_item_data:item Enchantments set from entity @s SelectedItem.tag.Enchantments
item modify entity @s weapon.mainhand copied_item_data:restore
execute as @a run item modify entity @s[tag=example] hotbar.0 copied_item_data:compass
item modify block ~ ~1 ~ container.3 copied_item_data:compass
loot replace entity @s weapon.offhand loot copied_item_data:stick
item modify entity @s weapon.mainhand copied_item_data:everything
loot replace entity @s weapon.mainhand loot copied_item_data:axe
loot spawn ~ ~1 ~ loot copied_item_data:axe
loot give @a loot copied_item_data:stick
