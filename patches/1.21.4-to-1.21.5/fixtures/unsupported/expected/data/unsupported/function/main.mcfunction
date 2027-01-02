data modify storage unsupported:a text set value {text:"Hi"}
give @s stick[custom_data={n:{text:"a"}}]
give @s stick[custom_name='{"text":']
execute as @e[type=#datapack_patcher:potion] run say potion
execute if items entity @s weapon *[hide_tooltip] run say hidden
data get entity @s HandItems
function datapack_patcher:unsupported/main_1
data modify storage a:b name set from entity @s CustomName
summon zombie ~ ~ ~ {TileX:1}
execute as @e[nbt={CanDuplicate:0b}] run say allay
execute summon area_effect_cloud run execute at @s run say cloud
summon zombie ~ ~ ~ {attributes:[{id:"minecraft:max_health",base:100.0}],Health:20.0f}
playsound minecraft:entity.wolf.growl master @a
place feature oak_bees_0002_leaf_litter
$give @s stick[unbreakable={show_in_tooltip:$(show)}]
execute if data entity @s Item.components."minecraft:can_break".predicates[0] run say yes
tellraw @a {"text":"a","click_event":{"action":"run_command","command":"/say a"}}
data get storage a:b HandItems
$summon zombie ~ ~ ~ {HandItems:$(items)}
data modify storage a:b name set value '"Bob"'
