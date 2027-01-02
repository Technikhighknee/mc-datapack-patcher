data remove block 0 0 0 Items[0].components."minecraft:food"
data remove block 0 0 0 Items[0].components."minecraft:consumable"
data remove block 0 0 0 Items[0].components."minecraft:use_remainder"
data modify block 0 0 0 Items[0].components merge value {"minecraft:food":{nutrition:2,saturation:1f},"minecraft:consumable":{consume_seconds:2f}}
