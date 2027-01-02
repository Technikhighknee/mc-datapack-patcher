$data modify storage datapack_patcher:copied value set from entity @s SelectedItem.components."minecraft:stored_enchantments".levels."$(key)"
$data remove entity @s SelectedItem.components."minecraft:stored_enchantments".levels."$(key)"
function datapack_patcher:data_paths/data_4 with storage datapack_patcher:copied
