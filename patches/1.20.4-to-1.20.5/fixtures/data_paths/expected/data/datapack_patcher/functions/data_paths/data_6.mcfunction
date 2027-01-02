data remove storage datapack_patcher:copied text
data modify storage datapack_patcher:copied text set from storage data_paths:books list[0]
execute unless data storage datapack_patcher:copied text run return fail
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:aqua_affinity" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:aqua_affinity"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:bane_of_arthropods" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:bane_of_arthropods"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:binding_curse" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:binding_curse"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:blast_protection" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:blast_protection"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:channeling" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:channeling"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:depth_strider" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:depth_strider"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:efficiency" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:efficiency"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:feather_falling" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:feather_falling"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:fire_aspect" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:fire_aspect"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:fire_protection" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:fire_protection"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:flame" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:flame"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:fortune" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:fortune"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:frost_walker" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:frost_walker"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:impaling" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:impaling"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:infinity" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:infinity"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:knockback" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:knockback"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:looting" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:looting"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:loyalty" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:loyalty"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:luck_of_the_sea" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:luck_of_the_sea"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:lure" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:lure"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:mending" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:mending"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:multishot" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:multishot"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:piercing" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:piercing"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:power" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:power"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:projectile_protection" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:projectile_protection"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:protection" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:protection"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:punch" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:punch"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:quick_charge" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:quick_charge"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:respiration" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:respiration"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:riptide" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:riptide"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:sharpness" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:sharpness"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:silk_touch" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:silk_touch"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:smite" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:smite"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:soul_speed" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:soul_speed"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:sweeping_edge" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:sweeping_edge"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:swift_sneak" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:swift_sneak"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:thorns" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:thorns"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:unbreaking" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:unbreaking"}
execute if data entity @s SelectedItem.components."minecraft:stored_enchantments".levels."minecraft:vanishing_curse" run return run function datapack_patcher:data_paths/data_5 {key:"minecraft:vanishing_curse"}
return fail
