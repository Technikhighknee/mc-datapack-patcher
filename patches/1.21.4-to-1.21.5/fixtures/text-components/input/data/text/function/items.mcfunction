# custom_name='{"text":"comment"}' stays
give @s stick[custom_name='{"text":"Wand","color":"red","italic":false}']
give @s minecraft:stick[minecraft:lore=['"Line 1"','{"text":"It\'s","bold":true}','["a",{"text":"b"}]'],minecraft:item_name='"Name"'] 2
give @s written_book[written_book_content={title:"Guide",author:"Me",pages:[{raw:'{"text":"One"}'},{raw:'"Two"',filtered:'"2"'}]}]
give @s writable_book[writable_book_content={pages:[{raw:"{\"text\":\"stays\"}"}]}]
give @s stick[custom_name=Wand,custom_data={lore:["{x"]}]
say custom_name='{"text":"chat"}'
execute as @a run give @s stick 1
execute if items entity @s weapon.* *[custom_name='"Wand"'|custom_name='"Staff"',count~{min:2}] run say hi
execute as @a[nbt={SelectedItem:{components:{"minecraft:custom_name":'"Wand"'}}}] run say hi
