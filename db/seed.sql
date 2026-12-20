INSERT INTO operation_statuses (code, title, sort_order) VALUES
  ('DRAFT', 'Черновик', 1),
  ('PENDING', 'На согласовании', 2),
  ('ACTIVE', 'Активна', 3),
  ('PAUSED', 'Приостановлена', 4),
  ('COMPLETED', 'Завершена', 5),
  ('FAILED', 'Провалена', 6)
ON CONFLICT DO NOTHING;

INSERT INTO stage_statuses (code, title, weight_percent, sort_order) VALUES
  ('PLANNED', 'Запланирован', 0, 1),
  ('IN_PROGRESS', 'В работе', 50, 2),
  ('REVIEW', 'На проверке', 75, 3),
  ('DONE', 'Завершён', 100, 4)
ON CONFLICT DO NOTHING;

INSERT INTO threat_levels (code, title, sort_order) VALUES
  ('LOW', 'Низкий', 1),
  ('MEDIUM', 'Средний', 2),
  ('HIGH', 'Высокий', 3),
  ('OMEGA', 'Омега', 4)
ON CONFLICT DO NOTHING;

INSERT INTO secrecy_levels (code, title, sort_order) VALUES
  ('OPEN', 'Открыто', 1),
  ('SECRET', 'Секретно', 2),
  ('TOP_SECRET', 'Совершенно секретно', 3)
ON CONFLICT DO NOTHING;

INSERT INTO operations (id, code_name, title, description, threat_level_code, secrecy_code, status_code, start_date, planned_end_date, actual_end_date) VALUES
  ('22222222-2222-4222-8222-222222222201', 'S-2041', 'Тень над Манхэттеном', 'Операция прикрытия объекта в центре города', 'HIGH', 'SECRET', 'ACTIVE', '2026-02-01', '2026-03-15', NULL),
  ('22222222-2222-4222-8222-222222222202', 'S-2087', 'Протокол Омега', 'Закрытый протокол реагирования', 'OMEGA', 'TOP_SECRET', 'DRAFT', NULL, '2026-05-01', NULL),
  ('22222222-2222-4222-8222-222222222203', 'S-1990', 'Открытая тренировка', 'Плановые учения личного состава', 'LOW', 'OPEN', 'COMPLETED', '2025-11-10', '2025-12-01', '2025-11-28')
ON CONFLICT DO NOTHING;

INSERT INTO stages (id, operation_id, number, title, description, status_code) VALUES
  ('33333333-3333-4333-8333-333333333301', '22222222-2222-4222-8222-222222222201', 1, 'Сбор разведданных', 'Разведка периметра', 'DONE'),
  ('33333333-3333-4333-8333-333333333302', '22222222-2222-4222-8222-222222222201', 2, 'Внедрение агента', 'Работа под прикрытием', 'IN_PROGRESS'),
  ('33333333-3333-4333-8333-333333333303', '22222222-2222-4222-8222-222222222201', 3, 'Эвакуация группы', 'Выход из сектора', 'PLANNED'),
  ('33333333-3333-4333-8333-333333333304', '22222222-2222-4222-8222-222222222203', 1, 'Постановка задачи', 'Инструктаж', 'DONE'),
  ('33333333-3333-4333-8333-333333333305', '22222222-2222-4222-8222-222222222203', 2, 'Отработка действий', 'Учебный прогон', 'DONE')
ON CONFLICT DO NOTHING;

INSERT INTO accounts (id, email, password_hash, full_name, callsign, role, email_confirmed, is_logged_in, is_blocked, operation_id, operation_assigned_at) VALUES
  ('11111111-1111-4111-8111-111111111101', 'fury@shield.example', '$2b$10$jqevDWS0gXhYa91tL8U2Xe7w.VWcVE/z6LdvEbha4ft23SreYywIS', 'Фьюри Николас Джозеф', 'Директор', 'ADMIN', true, false, false, NULL, NULL),
  ('11111111-1111-4111-8111-111111111102', 'hill@shield.example', '$2b$10$jqevDWS0gXhYa91tL8U2Xe7w.VWcVE/z6LdvEbha4ft23SreYywIS', 'Хилл Мария', 'Куратор-1', 'OPERATOR', true, false, false, NULL, NULL),
  ('11111111-1111-4111-8111-111111111103', 'coulson@shield.example', '$2b$10$jqevDWS0gXhYa91tL8U2Xe7w.VWcVE/z6LdvEbha4ft23SreYywIS', 'Колсон Фил', 'Куратор-2', 'OPERATOR', true, false, false, NULL, NULL),
  ('11111111-1111-4111-8111-111111111104', 'wilson@shield.example', '$2b$10$jqevDWS0gXhYa91tL8U2Xe7w.VWcVE/z6LdvEbha4ft23SreYywIS', 'Уилсон Сэм', 'Сокол', 'USER', true, true, false, '22222222-2222-4222-8222-222222222201', now()),
  ('11111111-1111-4111-8111-111111111105', 'romanova@shield.example', '$2b$10$jqevDWS0gXhYa91tL8U2Xe7w.VWcVE/z6LdvEbha4ft23SreYywIS', 'Романов Наталья', 'Вдова', 'USER', true, true, false, '22222222-2222-4222-8222-222222222201', now()),
  ('11111111-1111-4111-8111-111111111106', 'parker@shield.example', '$2b$10$jqevDWS0gXhYa91tL8U2Xe7w.VWcVE/z6LdvEbha4ft23SreYywIS', 'Паркер Питер', 'Паук', 'USER', true, false, false, NULL, NULL)
ON CONFLICT DO NOTHING;