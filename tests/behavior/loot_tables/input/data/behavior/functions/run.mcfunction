setblock 1 90 1 minecraft:chest
execute store result storage behavior:result stacks int 1 run loot insert 1 90 1 loot behavior:chest
execute store success storage behavior:result sword int 1 if block 1 90 1 minecraft:chest{Items:[{id:"minecraft:diamond_sword"}]}
execute store success storage behavior:result unbreakable int 1 if block 1 90 1 minecraft:chest{Items:[{id:"minecraft:diamond_sword",tag:{Unbreakable:1b}}]}
execute store success storage behavior:result custom_data int 1 if block 1 90 1 minecraft:chest{Items:[{id:"minecraft:diamond_sword",tag:{level:3}}]}
execute store success storage behavior:result wrong_custom_data int 1 if block 1 90 1 minecraft:chest{Items:[{id:"minecraft:diamond_sword",tag:{level:4}}]}
execute store success storage behavior:result mending int 1 if block 1 90 1 minecraft:chest{Items:[{tag:{Enchantments:[{id:"minecraft:mending",lvl:1s}]}}]}
execute store success storage behavior:result arrows int 1 if block 1 90 1 minecraft:chest{Items:[{id:"minecraft:arrow",Count:8b}]}
execute store success storage behavior:result grass int 1 if block 1 90 1 minecraft:chest{Items:[{id:"minecraft:grass",Count:1b}]}
execute store success storage behavior:result bedrock int 1 if block 1 90 1 minecraft:chest{Items:[{id:"minecraft:bedrock"}]}
