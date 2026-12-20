require('dotenv').config();
const express = require('express');
const { attachUser } = require('./middleware/auth');
const { errorHandler } = require('./errors');

const app = express();
app.use(express.json());
app.use(attachUser);

app.use('/api/v1/auth', require('./routes/auth'));
app.use('/api/v1/account', require('./routes/account'));
app.use('/api/v1/dictionaries', require('./routes/dictionaries'));
app.use('/api/v1/operations', require('./routes/operations'));
app.use('/api/v1/operations/:operationId/stages', require('./routes/stages'));
app.use('/api/v1/users', require('./routes/users'));
app.use('/api/v1/operators', require('./routes/operators'));
const swaggerUi = require('swagger-ui-express');
const swaggerDocument = require('./swagger');

app.use(errorHandler);

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`S.H.I.E.L.D. API listening on :${port}`));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.get('/', (req, res) => res.redirect('/api-docs'));
