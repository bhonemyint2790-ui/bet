const bcrypt = require('bcryptjs');
const hash = '$2b$10$y8Pevevl4M16ux2bj4xYluCyzFdUF1meyoRkqF/qjS.ep.pxlfowG';
const pass = '123456789987654321';

bcrypt.compare(pass, hash, (err, res) => {
    console.log('Match:', res);
});
