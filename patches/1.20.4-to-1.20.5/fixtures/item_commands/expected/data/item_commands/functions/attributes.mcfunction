# Hidden attributes need the default attributes of weapons
give @s diamond_sword[attribute_modifiers={modifiers:[{type:"minecraft:generic.attack_damage",uuid:[I;-885041709,1683771192,-1533567981,-1556236849],amount:6,name:"Weapon modifier",operation:"add_value",slot:"mainhand"},{type:"minecraft:generic.attack_speed",uuid:[I;-98353636,1098926181,-1340359474,-1752847197],amount:-2.4000000953674316,name:"Weapon modifier",operation:"add_value",slot:"mainhand"}],show_in_tooltip:false}]
give @s diamond_chestplate[attribute_modifiers={modifiers:[],show_in_tooltip:false}]

# Lists without a valid modifier removed the default attributes
give @s iron_axe[attribute_modifiers={modifiers:[]}]
give @s iron_axe[attribute_modifiers={modifiers:[]}]
