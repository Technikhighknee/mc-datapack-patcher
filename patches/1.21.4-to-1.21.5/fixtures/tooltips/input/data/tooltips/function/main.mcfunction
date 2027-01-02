give @s diamond_sword[enchantments={levels:{sharpness:5},show_in_tooltip:false},unbreakable={show_in_tooltip:false}]
give @s diamond_sword[enchantments={levels:{"minecraft:sharpness":5}},unbreakable={show_in_tooltip:true}]
give @s diamond_sword[enchantments={sharpness:5},unbreakable={},!food]
give @s stick[attribute_modifiers={modifiers:[{type:"attack_damage",amount:5,operation:"add_value",id:"a:b"}],show_in_tooltip:false}]
give @s leather_helmet[dyed_color={rgb:255},trim={material:"iron",pattern:"bolt",show_in_tooltip:0b}]
give @s stone[can_break={predicates:[{blocks:"stone"},{blocks:"dirt"}]},can_place_on={predicates:[{blocks:"stone"}],show_in_tooltip:false}]
give @s stick[jukebox_playable={song:"cat"},hide_tooltip={}]
give @s potion[minecraft:hide_additional_tooltip={}]
give @s white_banner[banner_patterns=[{pattern:"cross",color:"red"}],hide_additional_tooltip={}]
execute if items entity @s weapon *[enchantments={levels:{sharpness:5},show_in_tooltip:false}] run say yes
execute if items entity @s weapon *[enchantments~[{enchantments:"sharpness",levels:{min:2}}]] run say yes
execute if data entity @s SelectedItem.components."minecraft:enchantments".levels."minecraft:sharpness" run say yes
data modify entity @s Item.components."minecraft:enchantments" set value {levels:{sharpness:1}}
data modify entity @s Item.components merge value {"minecraft:unbreakable":{show_in_tooltip:0b}}
setblock ~ ~ ~ chest{Items:[{Slot:0b,id:"stone",count:1,components:{"minecraft:hide_tooltip":{}}}]}
give @s tropical_fish_bucket[bucket_entity_data={BucketVariantTag:67502849}]
give @s axolotl_bucket[bucket_entity_data={Variant:2,Age:5}]
give @s painting[entity_data={id:"minecraft:painting",variant:"minecraft:kebab"}]
setblock ~ ~ ~ note_block[instrument=harp,note=3]
say hide_tooltip={} show_in_tooltip:false
$give @s diamond_sword[enchantments={levels:{$(enchantment):$(level)}}]
data modify entity @s Item.components."minecraft:hide_additional_tooltip" set value {}
data remove entity @s Item.components."minecraft:enchantments".show_in_tooltip
