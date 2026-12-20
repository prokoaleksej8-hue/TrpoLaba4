const swaggerUi = require('swagger-ui-express');

const uuidParam = (name, description) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'string', format: 'uuid' },
});

const jsonBody = (example, requiredFields = []) => ({
  required: true,
  content: {
    'application/json': {
      schema: {
        type: 'object',
        ...(requiredFields.length ? { required: requiredFields } : {}),
        properties: Object.fromEntries(
          Object.entries(example).map(([k, v]) => [
            k,
            {
              type:
                v === null
                  ? 'string'
                  : Array.isArray(v)
                  ? 'array'
                  : typeof v === 'number'
                  ? 'number'
                  : typeof v === 'boolean'
                  ? 'boolean'
                  : 'string',
              ...(v === null ? { nullable: true } : {}),
            },
          ])
        ),
      },
      example,
    },
  },
});

const okRes = (description, example) => ({
  description,
  content: {
    'application/json': {
      example: { data: example },
    },
  },
});

const errRes = (description, code) => ({
  description,
  content: {
    'application/json': {
      example: { error: { code, message: description } },
    },
  },
});

const authHeader = [{ UserAuth: [] }];

const spec = {
  openapi: '3.0.3',
  info: {
    title: 'S.H.I.E.L.D. Archive API',
    version: '1.0.0',
    description:
      'Полная спецификация REST API (31 метод). Для авторизованных запросов укажите UUID из POST /auth/login в Authorize (заголовок X-User-Id).',
  },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: {
      UserAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'X-User-Id',
        description: 'UUID активной сессии из ответа POST /api/v1/auth/login',
      },
    },
  },
  tags: [
    { name: 'Auth', description: 'Регистрация, вход, выход и восстановление пароля' },
    { name: 'Account', description: 'Собственная учётная запись' },
    { name: 'Dictionaries', description: 'Справочники статусов и уровней угрозы' },
    { name: 'Operations', description: 'Картотека операций' },
    { name: 'Stages', description: 'Этапы операций и расчёт процента выполнения' },
    { name: 'Team & Users', description: 'Состав команды и учётные записи пользователей' },
    { name: 'Operators', description: 'Управление учётными записями операторов (ADMIN)' },
  ],
  paths: {
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: '1. Регистрация (Гость)',
        requestBody: jsonBody(
          {
            email: 'parker@shield.example',
            password: 'Spider12345',
            fullName: 'Паркер Питер Бенджамин',
            callsign: 'Паук',
          },
          ['email', 'password', 'fullName', 'callsign']
        ),
        responses: {
          201: okRes('Создано', {
            accountId: '11111111-1111-4111-8111-111111111106',
            email: 'parker@shield.example',
            emailConfirmed: false,
          }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('ALREADY_AUTHENTICATED', 'ALREADY_AUTHENTICATED'),
          409: errRes('EMAIL_ALREADY_EXISTS / CALLSIGN_ALREADY_EXISTS', 'EMAIL_ALREADY_EXISTS'),
        },
      },
    },
    '/auth/confirm-email': {
      post: {
        tags: ['Auth'],
        summary: '2. Подтверждение email (Гость)',
        requestBody: jsonBody({ email: 'parker@shield.example' }, ['email']),
        responses: {
          200: okRes('Подтверждено', { emailConfirmed: true }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('ALREADY_AUTHENTICATED', 'ALREADY_AUTHENTICATED'),
          404: errRes('ACCOUNT_NOT_FOUND', 'ACCOUNT_NOT_FOUND'),
          409: errRes('EMAIL_ALREADY_CONFIRMED', 'EMAIL_ALREADY_CONFIRMED'),
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: '3. Авторизация (Гость)',
        requestBody: jsonBody(
          { email: 'fury@shield.example', password: 'furry' },
          ['email', 'password']
        ),
        responses: {
          200: okRes('Вход выполнен', {
            id: '11111111-1111-4111-8111-111111111101',
            email: 'fury@shield.example',
            fullName: 'Фьюри Николас Джозеф',
            callsign: 'Директор',
            role: 'ADMIN',
          }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          401: errRes('INVALID_CREDENTIALS', 'INVALID_CREDENTIALS'),
          403: errRes('EMAIL_NOT_CONFIRMED / ACCOUNT_BLOCKED / ALREADY_AUTHENTICATED', 'ACCOUNT_BLOCKED'),
        },
      },
    },
    '/auth/password-reset': {
      post: {
        tags: ['Auth'],
        summary: '4. Восстановление пароля (Гость)',
        requestBody: jsonBody(
          { email: 'wilson@shield.example', newPassword: 'Falcon98765' },
          ['email', 'newPassword']
        ),
        responses: {
          200: okRes('Пароль изменён', { passwordChanged: true }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('EMAIL_NOT_CONFIRMED / ALREADY_AUTHENTICATED', 'EMAIL_NOT_CONFIRMED'),
          404: errRes('ACCOUNT_NOT_FOUND', 'ACCOUNT_NOT_FOUND'),
        },
      },
    },
    '/account': {
      get: {
        tags: ['Account'],
        summary: '5. Информация о своей учётной записи',
        security: authHeader,
        responses: {
          200: okRes('Профиль', {
            id: '11111111-1111-4111-8111-111111111101',
            email: 'fury@shield.example',
            fullName: 'Фьюри Николас Джозеф',
            callsign: 'Директор',
            role: 'ADMIN',
            emailConfirmed: true,
            operationId: null,
          }),
          401: errRes('UNAUTHORIZED', 'UNAUTHORIZED'),
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: '6. Выход из учётной записи',
        security: authHeader,
        responses: {
          200: okRes('Выход выполнен', { loggedOut: true }),
          401: errRes('UNAUTHORIZED', 'UNAUTHORIZED'),
        },
      },
    },
    '/dictionaries/operation-statuses': {
      get: {
        tags: ['Dictionaries'],
        summary: '7. Справочник статусов операции',
        responses: {
          200: okRes('Справочник', [{ code: 'DRAFT', title: 'Черновик', sortOrder: 1 }]),
        },
      },
    },
    '/dictionaries/stage-statuses': {
      get: {
        tags: ['Dictionaries'],
        summary: '8. Справочник статусов этапа',
        security: authHeader,
        responses: {
          200: okRes('Справочник', [
            { code: 'PLANNED', title: 'Запланирован', weightPercent: 0, sortOrder: 1 },
          ]),
          401: errRes('UNAUTHORIZED', 'UNAUTHORIZED'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
        },
      },
    },
    '/dictionaries/threat-levels': {
      get: {
        tags: ['Dictionaries'],
        summary: '9. Справочник уровней угрозы',
        responses: {
          200: okRes('Справочник', [{ code: 'LOW', title: 'Низкий', sortOrder: 1 }]),
        },
      },
    },
    '/operations': {
      get: {
        tags: ['Operations'],
        summary: '10. Список операций',
        security: [{}, ...authHeader],
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string' } },
          { name: 'secrecy', in: 'query', schema: { type: 'string' } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1 } },
        ],
        responses: {
          200: okRes('Список операций', []),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
        },
      },
      post: {
        tags: ['Operations'],
        summary: '12. Создание операции (ADMIN)',
        security: authHeader,
        requestBody: jsonBody(
          {
            codeName: 'S-2041',
            title: 'Тень над Манхэттеном',
            description: 'Операция прикрытия объекта в центре города',
            threatLevelCode: 'HIGH',
            secrecyCode: 'SECRET',
            plannedEndDate: '2026-03-15',
          },
          ['codeName', 'title', 'description', 'threatLevelCode', 'secrecyCode', 'plannedEndDate']
        ),
        responses: {
          201: okRes('Создано', { id: '22222222-2222-4222-8222-222222222201', codeName: 'S-2041' }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          409: errRes('CODE_NAME_ALREADY_EXISTS', 'CODE_NAME_ALREADY_EXISTS'),
        },
      },
    },
    '/operations/{operationId}': {
      get: {
        tags: ['Operations'],
        summary: '11. Одна операция',
        security: [{}, ...authHeader],
        parameters: [uuidParam('operationId', 'UUID операции')],
        responses: {
          200: okRes('Карточка операции', {}),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('OPERATION_NOT_FOUND', 'OPERATION_NOT_FOUND'),
        },
      },
      patch: {
        tags: ['Operations'],
        summary: '13. Редактирование операции (ADMIN)',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции')],
        requestBody: jsonBody({ threatLevelCode: 'OMEGA', plannedEndDate: '2026-04-01' }),
        responses: {
          200: okRes('Обновлено', {}),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('OPERATION_NOT_FOUND', 'OPERATION_NOT_FOUND'),
        },
      },
      delete: {
        tags: ['Operations'],
        summary: '15. Удаление операции (ADMIN)',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции')],
        responses: {
          200: okRes('Удалено', { deleted: true }),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('OPERATION_NOT_FOUND', 'OPERATION_NOT_FOUND'),
        },
      },
    },
    '/operations/{operationId}/status': {
      patch: {
        tags: ['Operations'],
        summary: '14. Изменение статуса операции (OPERATOR, ADMIN)',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции')],
        requestBody: jsonBody({ statusCode: 'ACTIVE' }, ['statusCode']),
        responses: {
          200: okRes('Статус изменён', { status: { code: 'ACTIVE', title: 'Активна' } }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('OPERATION_NOT_FOUND', 'OPERATION_NOT_FOUND'),
          409: errRes('INVALID_STATUS_TRANSITION', 'INVALID_STATUS_TRANSITION'),
        },
      },
    },
    '/operations/{operationId}/stages': {
      get: {
        tags: ['Stages'],
        summary: '16. Список этапов операции',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции')],
        responses: {
          200: okRes('Список этапов', []),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('OPERATION_NOT_FOUND', 'OPERATION_NOT_FOUND'),
        },
      },
      post: {
        tags: ['Stages'],
        summary: '18. Создание этапа (OPERATOR, ADMIN)',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции')],
        requestBody: jsonBody(
          { number: 4, title: 'Эвакуация группы', description: 'Вывод агентов из зоны' },
          ['number', 'title']
        ),
        responses: {
          201: okRes('Этап создан', { id: '33333333-3333-4333-8333-333333333304', number: 4 }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('OPERATION_NOT_FOUND', 'OPERATION_NOT_FOUND'),
          409: errRes('STAGE_NUMBER_ALREADY_EXISTS', 'STAGE_NUMBER_ALREADY_EXISTS'),
        },
      },
    },
    '/operations/{operationId}/stages/{stageId}': {
      get: {
        tags: ['Stages'],
        summary: '17. Один этап',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции'), uuidParam('stageId', 'UUID этапа')],
        responses: {
          200: okRes('Этап', {}),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('STAGE_NOT_FOUND', 'STAGE_NOT_FOUND'),
        },
      },
      patch: {
        tags: ['Stages'],
        summary: '19. Редактирование этапа (OPERATOR, ADMIN)',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции'), uuidParam('stageId', 'UUID этапа')],
        requestBody: jsonBody({ title: 'Эвакуация группы', number: 3 }),
        responses: {
          200: okRes('Обновлено', {}),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('STAGE_NOT_FOUND', 'STAGE_NOT_FOUND'),
          409: errRes('STAGE_NUMBER_ALREADY_EXISTS', 'STAGE_NUMBER_ALREADY_EXISTS'),
        },
      },
      delete: {
        tags: ['Stages'],
        summary: '21. Удаление этапа (OPERATOR, ADMIN)',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции'), uuidParam('stageId', 'UUID этапа')],
        responses: {
          200: okRes('Удалено', { deleted: true }),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('STAGE_NOT_FOUND', 'STAGE_NOT_FOUND'),
        },
      },
    },
    '/operations/{operationId}/stages/{stageId}/status': {
      patch: {
        tags: ['Stages'],
        summary: '20. Изменение статуса этапа',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции'), uuidParam('stageId', 'UUID этапа')],
        requestBody: jsonBody({ statusCode: 'IN_PROGRESS' }, ['statusCode']),
        responses: {
          200: okRes('Статус изменён', {
            id: '33333333-3333-4333-8333-333333333302',
            status: { code: 'IN_PROGRESS', title: 'В работе' },
            operationCompletionPercent: 50,
          }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('STAGE_NOT_FOUND', 'STAGE_NOT_FOUND'),
          409: errRes('STAGE_STATUS_TRANSITION_NOT_ALLOWED', 'STAGE_STATUS_TRANSITION_NOT_ALLOWED'),
        },
      },
    },
    '/operations/{operationId}/team': {
      get: {
        tags: ['Team & Users'],
        summary: '22. Состав команды операции',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции')],
        responses: {
          200: okRes('Состав команды', []),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('OPERATION_NOT_FOUND', 'OPERATION_NOT_FOUND'),
        },
      },
      post: {
        tags: ['Team & Users'],
        summary: '25. Закрепление агента за операцией (OPERATOR, ADMIN)',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции')],
        requestBody: jsonBody({ accountId: '11111111-1111-4111-8111-111111111105' }, ['accountId']),
        responses: {
          201: okRes('Закреплён', {
            accountId: '11111111-1111-4111-8111-111111111105',
            operationId: '22222222-2222-4222-8222-222222222201',
            assignedAt: '2026-03-01T12:00:00.000Z',
          }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('ACCOUNT_NOT_FOUND', 'ACCOUNT_NOT_FOUND'),
          409: errRes('AGENT_ALREADY_ASSIGNED', 'AGENT_ALREADY_ASSIGNED'),
        },
      },
    },
    '/operations/{operationId}/team/{accountId}': {
      delete: {
        tags: ['Team & Users'],
        summary: '26. Открепление агента от операции (OPERATOR, ADMIN)',
        security: authHeader,
        parameters: [uuidParam('operationId', 'UUID операции'), uuidParam('accountId', 'UUID агента')],
        responses: {
          200: okRes('Откреплён', { unassigned: true }),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('AGENT_NOT_ASSIGNED', 'AGENT_NOT_ASSIGNED'),
        },
      },
    },
    '/users': {
      get: {
        tags: ['Team & Users'],
        summary: '23. Список Пользователей (OPERATOR, ADMIN)',
        security: authHeader,
        parameters: [{ name: 'q', in: 'query', schema: { type: 'string' } }],
        responses: {
          200: okRes('Список агентов', []),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
        },
      },
    },
    '/users/{accountId}': {
      patch: {
        tags: ['Team & Users'],
        summary: '24. Редактирование данных Пользователя (OPERATOR, ADMIN)',
        security: authHeader,
        parameters: [uuidParam('accountId', 'UUID учётной записи')],
        requestBody: jsonBody({
          callsign: 'Сокол',
          operationId: '22222222-2222-4222-8222-222222222201',
        }),
        responses: {
          200: okRes('Обновлено', { id: '11111111-1111-4111-8111-111111111104', callsign: 'Сокол' }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('ACCOUNT_NOT_FOUND', 'ACCOUNT_NOT_FOUND'),
          409: errRes('CALLSIGN_ALREADY_EXISTS', 'CALLSIGN_ALREADY_EXISTS'),
        },
      },
    },
    '/operators': {
      get: {
        tags: ['Operators'],
        summary: '27. Список Операторов (ADMIN)',
        security: authHeader,
        responses: {
          200: okRes('Список операторов', []),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
        },
      },
      post: {
        tags: ['Operators'],
        summary: '29. Создание Оператора (ADMIN)',
        security: authHeader,
        requestBody: jsonBody(
          {
            email: 'hill@shield.example',
            password: 'Hill12345',
            fullName: 'Хилл Мария',
            callsign: 'Куратор-1',
          },
          ['email', 'password', 'fullName', 'callsign']
        ),
        responses: {
          201: okRes('Создано', { id: '11111111-1111-4111-8111-111111111102', role: 'OPERATOR' }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          409: errRes('EMAIL_ALREADY_EXISTS / CALLSIGN_ALREADY_EXISTS', 'EMAIL_ALREADY_EXISTS'),
        },
      },
    },
    '/operators/{accountId}': {
      get: {
        tags: ['Operators'],
        summary: '28. Один Оператор (ADMIN)',
        security: authHeader,
        parameters: [uuidParam('accountId', 'UUID оператора')],
        responses: {
          200: okRes('Карточка оператора', {}),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('ACCOUNT_NOT_FOUND', 'ACCOUNT_NOT_FOUND'),
        },
      },
      patch: {
        tags: ['Operators'],
        summary: '30. Редактирование Оператора (ADMIN)',
        security: authHeader,
        parameters: [uuidParam('accountId', 'UUID оператора')],
        requestBody: jsonBody({ callsign: 'Куратор-1' }),
        responses: {
          200: okRes('Обновлено', {}),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('ACCOUNT_NOT_FOUND', 'ACCOUNT_NOT_FOUND'),
          409: errRes('EMAIL_ALREADY_EXISTS / CALLSIGN_ALREADY_EXISTS', 'EMAIL_ALREADY_EXISTS'),
        },
      },
    },
    '/operators/{accountId}/block': {
      patch: {
        tags: ['Operators'],
        summary: '31. Блокировка Оператора (ADMIN)',
        security: authHeader,
        parameters: [uuidParam('accountId', 'UUID оператора')],
        requestBody: jsonBody({ blocked: true }, ['blocked']),
        responses: {
          200: okRes('Статус блокировки изменён', {
            id: '11111111-1111-4111-8111-111111111103',
            isBlocked: true,
          }),
          400: errRes('VALIDATION_ERROR', 'VALIDATION_ERROR'),
          403: errRes('FORBIDDEN', 'FORBIDDEN'),
          404: errRes('ACCOUNT_NOT_FOUND', 'ACCOUNT_NOT_FOUND'),
        },
      },
    },
  },
};

function setupSwagger(app) {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec, { explorer: true }));
  app.get('/openapi.json', (req, res) => res.json(spec));
}

module.exports = { setupSwagger, spec };