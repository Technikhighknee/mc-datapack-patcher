# Checks ignore everything that they do not mention.
clear @s shulker_box[container~{items:{contains:[{predicates:{"minecraft:custom_data":"{example:{placed:1b}}"}}]}}]
clear @s chest[container~{items:{contains:[{items:"minecraft:stone",count:2}]}}]
clear @s bundle[bundle_contents~{items:{contains:[{}]}},custom_data~{Example:1}]
clear @s firework_rocket[fireworks~{explosions:{contains:[{has_twinkle:true}]}}]
clear @s firework_rocket[fireworks~{flight_duration:2}]
clear @s firework_star[firework_explosion~{shape:"large_ball"}]

# These numbers were 0 if they were missing.
give @s shulker_box[container=[{slot:0,item:{id:"minecraft:stone",count:1}}]]
give @s beehive[bees=[{entity_data:{id:"minecraft:bee"},ticks_in_hive:0,min_ticks_in_hive:0}]]
setblock ~ ~ ~ beehive{bees:[{entity_data:{id:"minecraft:bee"},ticks_in_hive:5,min_ticks_in_hive:0}]}
