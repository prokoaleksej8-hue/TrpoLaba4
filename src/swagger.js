const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Shield Archive API',
    version: '1.0.0',
    description: 'REST API для операций, этапов, кураторов и пользователей.',
  },
  servers: [{ url: 'http://localhost:3000/api/v1' }],
  components: {
    securitySchemes: {
      UserIdHeader: {
        type: 'apiKey',
        in: 'header',
        name: 'X-User-Id',
        description: 'UUID активного аккаунта (ADMIN: 11111111-1111-4111-8111-111111111101)',
      },
    },
  },
  security: [{ UserIdHeader: [] }],
  paths: {
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Вход в систему',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', example: 'fury@shield.example' },
                  password: { type: 'string', example: 'password' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Успешный вход' },
          401: { description: 'Неверные данные' },
          403: { description: 'Аккаунт заблокирован или уже авторизован' },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Выход из системы',
        responses: { 200: { description: 'Успешный выход' } },
      },
    },
    '/operations': {
      get: {
        tags: ['Operations'],
        summary: 'Список операций',
        responses: { 200: { description: 'Список операций' } },
      },
    },
    '/operations/{operationId}': {
      get: {
        tags: ['Operations'],
        summary: 'Детали операции с этапами и командой',
        parameters: [
          {
            name: 'operationId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid', example: '22222222-2222-4222-8222-222222222201' },
          },
        ],
        responses: {
          200: { description: 'Детали операции' },
          400: { description: 'VALIDATION_ERROR (некорректный UUID)' },
          404: { description: 'OPERATION_NOT_FOUND' },
        },
      },
    },
    '/operations/{operationId}/status': {
      patch: {
        tags: ['Operations'],
        summary: 'Смена статуса операции',
        parameters: [
          {
            name: 'operationId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid', example: '22222222-2222-4222-8222-222222222201' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['statusCode'],
                properties: {
                  statusCode: { type: 'string', example: 'COMPLETED' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Статус обновлён' },
          409: { description: 'INVALID_STATUS_TRANSITION' },
        },
      },
    },
    '/operators': {
      get: {
        tags: ['Operators'],
        summary: 'Список кураторов (только ADMIN)',
        responses: {
          200: { description: 'Список кураторов' },
          403: { description: 'FORBIDDEN' },
        },
      },
    },
    '/operators/{accountId}/block': {
      patch: {
        tags: ['Operators'],
        summary: 'Блокировка / разблокировка куратора',
        parameters: [
          {
            name: 'accountId',
            in: 'path',
            required: true,
            schema: { type: 'string', format: 'uuid', example: '11111111-1111-4111-8111-111111111102' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['blocked'],
                properties: { blocked: { type: 'boolean', example: true } },
              },
            },
          },
        },
        responses: { 200: { description: 'Статус блокировки обновлён' } },
      },
    },
    '/dictionaries/operation-statuses': {
      get: {
        tags: ['Dictionaries'],
        summary: 'Справочник статусов операций',
        security: [],
        responses: { 200: { description: 'OK' } },
      },
    },
    '/dictionaries/threat-levels': {
      get: {
        tags: ['Dictionaries'],
        summary: 'Справочник уровней угроз',
        security: [],
        responses: { 200: { description: 'OK' } },
      },
    },
  },
};

module.exports = swaggerDocument;
