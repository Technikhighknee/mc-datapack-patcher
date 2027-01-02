give @s diamond_sword[enchantments={sharpness:5},unbreakable={},tooltip_display={hidden_components:["minecraft:enchantments","minecraft:unbreakable"]}]
give @s diamond_sword[enchantments={"minecraft:sharpness":5},unbreakable={}]
give @s diamond_sword[enchantments={sharpness:5},unbreakable={},!food]
give @s stick[attribute_modifiers=[{type:"attack_damage",amount:5,operation:"add_value",id:"a:b"}],tooltip_display={hidden_components:["minecraft:attribute_modifiers"]}]
give @s leather_helmet[dyed_color=255,trim={material:"iron",pattern:"bolt"},tooltip_display={hidden_components:["minecraft:trim"]}]
give @s stone[can_break=[{blocks:"stone"},{blocks:"dirt"}],can_place_on={blocks:"stone"},tooltip_display={hidden_components:["minecraft:can_place_on"]}]
give @s stick[jukebox_playable="cat",tooltip_display={hide_tooltip:true}]
give @s potion[minecraft:tooltip_display={hidden_components:["minecraft:potion_contents"]}]
give @s white_banner[banner_patterns=[{pattern:"cross",color:"red"}],tooltip_display={hidden_components:["minecraft:banner_patterns"]}]
execute if items entity @s weapon *[enchantments={sharpness:5}] run say yes
execute if items entity @s weapon *[enchantments~[{enchantments:"sharpness",levels:{min:2}}]] run say yes
execute if data entity @s SelectedItem.components."minecraft:enchantments"."minecraft:sharpness" run say yes
data modify entity @s Item.components."minecraft:enchantments" set value {sharpness:1}
data modify entity @s Item.components merge value {"minecraft:unbreakable":{},"minecraft:tooltip_display":{hidden_components:["minecraft:unbreakable"]}}
setblock ~ ~ ~ chest{Items:[{Slot:0b,id:"stone",count:1,components:{"minecraft:tooltip_display":{hide_tooltip:true}}}]}
give @s tropical_fish_bucket[tropical_fish/pattern="blockfish",tropical_fish/base_color="pink",tropical_fish/pattern_color="yellow"]
give @s axolotl_bucket[bucket_entity_data={Age:5},axolotl/variant="gold"]
give @s painting[painting/variant="minecraft:kebab"]
setblock ~ ~ ~ note_block[instrument=harp,note=3]
say hide_tooltip={} show_in_tooltip:false
$give @s diamond_sword[enchantments={$(enchantment):$(level)}]
data modify entity @s Item.components."minecraft:tooltip_display" set value {hidden_components:["minecraft:banner_patterns","minecraft:bees","minecraft:block_entity_data","minecraft:block_state","minecraft:bundle_contents","minecraft:charged_projectiles","minecraft:container","minecraft:container_loot","minecraft:firework_explosion","minecraft:fireworks","minecraft:instrument","minecraft:map_id","minecraft:painting/variant","minecraft:pot_decorations","minecraft:potion_contents","minecraft:tropical_fish/pattern","minecraft:written_book_content"]}
data remove entity @s Item.components."minecraft:tooltip_display"
