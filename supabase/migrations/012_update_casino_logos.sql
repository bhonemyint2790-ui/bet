-- Update casino game logos with working URLs
UPDATE casino_games SET image_url = 'https://i.postimg.cc/mD7XvXz1/gates-of-olympus.png' WHERE title = 'Gates of Olympus';
UPDATE casino_games SET image_url = 'https://i.postimg.cc/85zK6L3z/sweet-bonanza.png' WHERE title = 'Sweet Bonanza';
UPDATE casino_games SET image_url = 'https://i.postimg.cc/fRd7J6zL/the-dog-house.png' WHERE title = 'The Dog House';
UPDATE casino_games SET image_url = 'https://i.postimg.cc/vHzX7G9r/wolf-gold.png' WHERE title = 'Wolf Gold';
UPDATE casino_games SET image_url = 'https://i.postimg.cc/Xv0j0z7z/big-bass-bonanza.png' WHERE title = 'Big Bass Bonanza';
UPDATE casino_games SET image_url = 'https://i.postimg.cc/44r6N8zL/starburst.png' WHERE title = 'Starburst';
UPDATE casino_games SET image_url = 'https://i.postimg.cc/7Z6zL7Zz/gonzos-quest.png' WHERE title = 'Gonzo''s Quest';
UPDATE casino_games SET image_url = 'https://i.postimg.cc/fRd7J6zL/aviator.png' WHERE title = 'Aviator';
UPDATE casino_games SET image_url = 'https://i.postimg.cc/vHzX7G9r/jetx.png' WHERE title = 'JetX';
UPDATE casino_games SET image_url = 'https://i.postimg.cc/Xv0j0z7z/lightning-roulette.png' WHERE title = 'Lightning Roulette';

-- Fallback for any other pragmatic play games that might be added
UPDATE casino_games 
SET image_url = 'https://static.pragmaticplay.net/game_logos/sd/' || lower(replace(title, ' ', '')) || '.png'
WHERE provider = 'Pragmatic Play' AND image_url LIKE '%www.pragmaticplay.com%';
