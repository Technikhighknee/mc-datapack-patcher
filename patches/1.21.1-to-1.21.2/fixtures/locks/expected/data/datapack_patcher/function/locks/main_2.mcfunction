data remove storage datapack_patcher:copied text
data modify storage datapack_patcher:copied text set from block 1 2 3 Items[0].components."minecraft:writable_book_content".pages[0].raw
execute if data storage datapack_patcher:copied text run function datapack_patcher:locks/main_1 with storage datapack_patcher:copied
