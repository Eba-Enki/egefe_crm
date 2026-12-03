-- EGEFE CRM - Migration 036
-- Teklif revizesi: her revize hangi sürümden alındığını (kaynak) ve hangi sürümlerin yerine geçtiğini tutar.
-- Yerine geçen sürüm açıkken silinirse, yerini aldığı sürümler önceki durumuna döner.
-- kaynak_no yazı olarak saklanır; kaynak teklif silinse de geçmişte görünür.
-- Eski revizelerde kaynak bilinmediği için bu alanlar boş kalır.
-- KOD YAYINLANMADAN ÖNCE, bir kez phpMyAdmin üzerinden çalıştırın.

SET NAMES utf8mb4;
ALTER TABLE quotes
  ADD COLUMN kaynak_id VARCHAR(40) NULL,
  ADD COLUMN kaynak_no VARCHAR(30) NULL,
  ADD COLUMN yerine_gecen_id VARCHAR(40) NULL,
  ADD COLUMN yerine_onceki_durum VARCHAR(30) NULL,
  ADD KEY idx_quotes_yerine_gecen (yerine_gecen_id);
