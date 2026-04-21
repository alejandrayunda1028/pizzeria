const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let db;

async function initializeDB() {
    db = await open({
        filename: path.join(__dirname, 'database.sqlite'),
        driver: sqlite3.Database
    });

    // Activar claves foráneas
    await db.exec('PRAGMA foreign_keys = ON;');

    // 1. Crear Tablas Escalables
    await db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            role TEXT DEFAULT 'client',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS ingredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT,
            type TEXT NOT NULL,
            category TEXT NOT NULL,
            price REAL NOT NULL,
            stock INTEGER NOT NULL DEFAULT 100,
            image TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            customer_name TEXT NOT NULL,
            total_price REAL NOT NULL,
            pizza_details TEXT,
            status TEXT DEFAULT 'pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS order_ingredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL,
            ingredient_id INTEGER NOT NULL,
            quantity INTEGER NOT NULL,
            FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
            FOREIGN KEY (ingredient_id) REFERENCES ingredients(id)
        );
    `);

    // 2. Población Inicial (Seeding Masivo)
    const usersCount = await db.get('SELECT COUNT(*) as count FROM users');
    if (usersCount.count === 0) {
        console.log('Sembrando base de datos con datos de prueba...');
        
        // A. Usuarios
        const users = [
            ['Admin Principal', 'admin@dartpizza.com', 'admin123', 'admin'],
            ['Juan Pérez', 'juan@email.com', 'cliente123', 'client'],
            ['María Gómez', 'maria@email.com', 'cliente123', 'client'],
            ['Carlos Ruiz', 'carlos@email.com', 'cliente123', 'client']
        ];
        for (const u of users) {
            await db.run('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', u);
        }

        // B. Ingredientes Completos (18 items realistas)
        const ingredients = [
            ['Masa Tradicional', 'Masa clásica italiana de grosor medio', 'dough', 'dough', 3000, 200, 'images/dough-traditional.png'],
            ['Masa Fina', 'Masa delgada y crujiente', 'dough', 'dough', 3500, 150, 'images/dough-thin.png'],
            ['Masa con Borde de Queso', 'Borde relleno de mozzarella', 'dough', 'dough', 5000, 100, 'images/dough-cheese.png'],
            
            ['Salsa de Tomate', 'Receta con tomates San Marzano', 'sauce', 'sauce', 1500, 300, 'images/sauce-tomato.png'],
            ['Salsa BBQ', 'Salsa dulce y ahumada', 'sauce', 'sauce', 2000, 150, 'images/sauce-bbq.png'],
            ['Salsa Alfredo', 'Crema, ajo y parmesano', 'sauce', 'sauce', 2500, 120, 'images/sauce-white.png'],
            
            ['Queso Mozzarella', 'Clásico queso fundido', 'cheese', 'topping', 2000, 500, 'images/cheese-mozzarella.png'],
            ['Parmesano', 'Parmesano envejecido rallado', 'cheese', 'topping', 2500, 200, 'images/cheese-parmesan.png'],
            ['Cheddar', 'Queso amarillo fundido', 'cheese', 'topping', 2200, 150, 'images/cheese-cheddar.png'],
            
            ['Pepperoni', 'Rodajas de salame picante', 'meat', 'topping', 2500, 300, 'images/topping-pepperoni.png'],
            ['Jamón', 'Jamón cocido premium', 'meat', 'topping', 2000, 250, 'images/topping-ham.png'],
            ['Tocino Ahumado', 'Bacon crujiente', 'meat', 'topping', 2800, 200, 'images/topping-bacon.png'],
            ['Pollo BBQ', 'Trozos marinados', 'meat', 'topping', 3000, 180, 'images/topping-chicken.png'],
            
            ['Champiñones', 'Frescos laminados', 'vegetable', 'topping', 1500, 200, 'images/topping-mushrooms.png'],
            ['Cebolla Morada', 'En aros crujientes', 'vegetable', 'topping', 1000, 250, 'images/topping-onion.png'],
            ['Pimiento Verde', 'Frescos picados', 'vegetable', 'topping', 1200, 200, 'images/topping-pepper.png'],
            ['Aceitunas', 'Negras sin carozo', 'vegetable', 'topping', 1500, 180, 'images/topping-olives.png'],
            ['Albahaca', 'Hojas aromáticas', 'herb', 'topping', 800, 100, 'images/topping-basil.png']
        ];
        
        for (const i of ingredients) {
            await db.run('INSERT INTO ingredients (name, description, type, category, price, stock, image) VALUES (?, ?, ?, ?, ?, ?, ?)', i);
        }

        // C. Pedidos de prueba vinculados a usuarios e ingredientes
        const sampleOrders = [
            { user_id: 2, name: 'Juan Pérez', total: 12500, status: 'delivered', details: '{"dough":"Masa Tradicional","sauce":"Salsa de Tomate","slices":8}', items: [{id: 1, q:1}, {id: 4, q:1}, {id: 7, q:2}, {id: 10, q:1}] },
            { user_id: 3, name: 'María Gómez', total: 16800, status: 'preparing', details: '{"dough":"Masa con Borde de Queso","sauce":"Salsa BBQ","slices":6}', items: [{id: 3, q:1}, {id: 5, q:1}, {id: 7, q:1}, {id: 13, q:1}, {id: 15, q:1}] },
            { user_id: 4, name: 'Carlos Ruiz', total: 10500, status: 'pending', details: '{"dough":"Masa Fina","sauce":"Salsa Alfredo","slices":4}', items: [{id: 2, q:1}, {id: 6, q:1}, {id: 8, q:1}, {id: 14, q:1}] }
        ];

        for (const o of sampleOrders) {
            const result = await db.run('INSERT INTO orders (user_id, customer_name, total_price, pizza_details, status) VALUES (?, ?, ?, ?, ?)', [o.user_id, o.name, o.total, o.details, o.status]);
            const orderId = result.lastID;
            for (const item of o.items) {
                await db.run('INSERT INTO order_ingredients (order_id, ingredient_id, quantity) VALUES (?, ?, ?)', [orderId, item.id, item.q]);
            }
        }
        console.log('Base de datos inicializada y sembrada con éxito.');
    }
}

initializeDB().catch(err => console.error('Error inicializando DB:', err));

// ================= RUTAS API =================

// 1. INGREDIENTES
app.get('/api/ingredients', async (req, res) => {
    try {
        const ingredients = await db.all('SELECT * FROM ingredients');
        res.json({ 
            doughs: ingredients.filter(i => i.category === 'dough'), 
            sauces: ingredients.filter(i => i.category === 'sauce'), 
            toppings: ingredients.filter(i => i.category === 'topping'),
            all: ingredients 
        });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 2. INVENTARIO
app.get('/api/inventory', async (req, res) => {
    try {
        const inventory = await db.all('SELECT id, name, type, stock, price FROM ingredients ORDER BY stock ASC');
        res.json(inventory);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/inventory/:id', async (req, res) => {
    try {
        await db.run('UPDATE ingredients SET stock = ? WHERE id = ?', [req.body.stock, req.params.id]);
        res.json({ message: 'Stock actualizado' });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 3. PEDIDOS
app.post('/api/orders', async (req, res) => {
    const { customer_name, total_price, items, used_ingredients } = req.body;
    try {
        await db.run('BEGIN TRANSACTION');
        const pizzaDetails = items && items.length > 0 ? JSON.stringify(items[0]) : '{}';
        
        const result = await db.run(
            'INSERT INTO orders (customer_name, total_price, pizza_details, status) VALUES (?, ?, ?, ?)',
            [customer_name, total_price, pizzaDetails, 'pending']
        );
        const orderId = result.lastID;
        
        for (const item of used_ingredients) {
            await db.run('INSERT INTO order_ingredients (order_id, ingredient_id, quantity) VALUES (?, ?, ?)', [orderId, item.id, item.quantity]);
            await db.run('UPDATE ingredients SET stock = stock - ? WHERE id = ?', [item.quantity, item.id]);
        }
        
        await db.run('COMMIT');
        res.status(201).json({ id: orderId, message: 'Pedido creado exitosamente' });
    } catch (err) {
        await db.run('ROLLBACK');
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/orders', async (req, res) => {
    try {
        const orders = await db.all('SELECT * FROM orders ORDER BY created_at DESC');
        for (let order of orders) {
            order.ingredients = await db.all(`
                SELECT i.name, oi.quantity 
                FROM order_ingredients oi 
                JOIN ingredients i ON oi.ingredient_id = i.id 
                WHERE oi.order_id = ?
            `, [order.id]);
        }
        res.json(orders);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 4. USUARIOS
app.get('/api/users', async (req, res) => {
    try {
        const users = await db.all('SELECT id, name, email, role, created_at FROM users');
        res.json(users);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// Iniciar Servidor
app.listen(PORT, () => {
    console.log(`Servidor avanzado corriendo en http://localhost:${PORT}`);
});
