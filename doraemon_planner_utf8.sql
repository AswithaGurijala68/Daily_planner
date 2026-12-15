-- MySQL dump 10.13  Distrib 8.0.46, for Linux (x86_64)
--
-- Host: localhost    Database: doraemon_planner
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `daily_completions`
--

DROP TABLE IF EXISTS `daily_completions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `daily_completions` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `completion_date` date NOT NULL,
  `completed_count` int NOT NULL DEFAULT '0',
  `total_count` int NOT NULL DEFAULT '0',
  `all_completed` tinyint(1) NOT NULL DEFAULT '0',
  `celebrated_at` datetime DEFAULT NULL,
  `quote_index` int DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_daily_comp` (`user_id`,`completion_date`),
  KEY `idx_daily_comp_user` (`user_id`,`completion_date`),
  CONSTRAINT `fk_daily_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `daily_completions`
--

LOCK TABLES `daily_completions` WRITE;
/*!40000 ALTER TABLE `daily_completions` DISABLE KEYS */;
INSERT INTO `daily_completions` VALUES ('0aab5d10-518e-4efc-bd67-54da80f01942','6e3616c0-0d8e-4c03-b063-7e7818baf06c','2026-12-16',1,2,0,NULL,NULL,'2026-12-14 15:32:13','2026-12-15 09:10:30'),('127566f2-394d-4251-b0dc-03b435a8dee3','6e3616c0-0d8e-4c03-b063-7e7818baf06c','2026-12-14',2,3,0,NULL,26,'2026-12-14 15:24:06','2026-12-15 05:18:44'),('36f7e27e-cd9b-45ed-a78e-051daa01bc2b','6e3616c0-0d8e-4c03-b063-7e7818baf06c','2026-12-15',3,3,1,'2026-12-15 09:10:11',15,'2026-12-14 15:43:47','2026-12-15 09:10:11'),('524d95a2-69c5-4ae9-999c-945fd88be620','6e3616c0-0d8e-4c03-b063-7e7818baf06c','2026-12-17',3,3,1,NULL,NULL,'2026-12-15 09:25:14','2026-12-15 09:25:38'),('5b4138b8-ef4c-4ede-99db-c21d70c10f6d','6e3616c0-0d8e-4c03-b063-7e7818baf06c','2026-08-01',0,1,0,NULL,NULL,'2026-12-15 05:25:05','2026-12-15 05:25:05'),('fdf09e05-6f95-4426-91cc-2e9f9ac2c027','6e3616c0-0d8e-4c03-b063-7e7818baf06c','2026-12-13',0,2,0,NULL,NULL,'2026-12-14 15:26:12','2026-12-14 15:32:07');
/*!40000 ALTER TABLE `daily_completions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `monthly_tasks`
--

DROP TABLE IF EXISTS `monthly_tasks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `monthly_tasks` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `year` smallint NOT NULL,
  `month` tinyint NOT NULL,
  `week_number` tinyint NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text,
  `color` varchar(20) NOT NULL DEFAULT '#93C5FD',
  `status` enum('pending','completed') NOT NULL DEFAULT 'pending',
  `completed_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_monthly_user_year` (`user_id`,`year`,`month`,`week_number`),
  CONSTRAINT `fk_monthly_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `monthly_tasks`
--

LOCK TABLES `monthly_tasks` WRITE;
/*!40000 ALTER TABLE `monthly_tasks` DISABLE KEYS */;
/*!40000 ALTER TABLE `monthly_tasks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notification_preferences`
--

DROP TABLE IF EXISTS `notification_preferences`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notification_preferences` (
  `user_id` char(36) NOT NULL,
  `browser_enabled` tinyint(1) NOT NULL DEFAULT '0',
  `push_enabled` tinyint(1) NOT NULL DEFAULT '0',
  `remind_before_session` tinyint(1) NOT NULL DEFAULT '1',
  `remind_before_minutes` int NOT NULL DEFAULT '5',
  `remind_on_start` tinyint(1) NOT NULL DEFAULT '1',
  `remind_on_ending` tinyint(1) NOT NULL DEFAULT '1',
  `remind_ending_minutes` int NOT NULL DEFAULT '10',
  `remind_on_end` tinyint(1) NOT NULL DEFAULT '1',
  `remind_next_session` tinyint(1) NOT NULL DEFAULT '1',
  `lunch_reminders` tinyint(1) NOT NULL DEFAULT '1',
  `break_reminders` tinyint(1) NOT NULL DEFAULT '1',
  `daily_celebration_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `sound_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `quiet_hours_enabled` tinyint(1) NOT NULL DEFAULT '0',
  `quiet_hours_start` time NOT NULL DEFAULT '23:00:00',
  `quiet_hours_end` time NOT NULL DEFAULT '07:00:00',
  `timezone` varchar(80) NOT NULL DEFAULT 'UTC',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_notif_pref_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notification_preferences`
--

LOCK TABLES `notification_preferences` WRITE;
/*!40000 ALTER TABLE `notification_preferences` DISABLE KEYS */;
INSERT INTO `notification_preferences` VALUES ('6e3616c0-0d8e-4c03-b063-7e7818baf06c',1,1,1,5,1,1,10,1,1,1,1,1,1,0,'23:00:00','07:00:00','Asia/Calcutta','2026-12-14 15:24:06','2026-12-14 15:39:44');
/*!40000 ALTER TABLE `notification_preferences` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `password_resets`
--

DROP TABLE IF EXISTS `password_resets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `password_resets` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `token_hash` varchar(64) NOT NULL,
  `expires_at` datetime NOT NULL,
  `used_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_hash` (`token_hash`),
  KEY `idx_reset_user` (`user_id`),
  CONSTRAINT `fk_reset_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `password_resets`
--

LOCK TABLES `password_resets` WRITE;
/*!40000 ALTER TABLE `password_resets` DISABLE KEYS */;
/*!40000 ALTER TABLE `password_resets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `personal_sent_notifications`
--

DROP TABLE IF EXISTS `personal_sent_notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `personal_sent_notifications` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `personal_task_id` char(36) NOT NULL,
  `reminder_signature` varchar(40) NOT NULL,
  `sent_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_personal_sent` (`user_id`,`personal_task_id`,`reminder_signature`),
  KEY `idx_personal_sent_user` (`user_id`,`sent_at`),
  KEY `fk_personal_sent_task` (`personal_task_id`),
  CONSTRAINT `fk_personal_sent_task` FOREIGN KEY (`personal_task_id`) REFERENCES `personal_tasks` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_personal_sent_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `personal_sent_notifications`
--

LOCK TABLES `personal_sent_notifications` WRITE;
/*!40000 ALTER TABLE `personal_sent_notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `personal_sent_notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `personal_tasks`
--

DROP TABLE IF EXISTS `personal_tasks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `personal_tasks` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text,
  `due_date` date NOT NULL,
  `reminder_time` time NOT NULL,
  `status` enum('pending','completed') NOT NULL DEFAULT 'pending',
  `completed_at` datetime DEFAULT NULL,
  `reminder_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_personal_user_status_date` (`user_id`,`status`,`due_date`,`reminder_time`),
  CONSTRAINT `fk_personal_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `personal_tasks`
--

LOCK TABLES `personal_tasks` WRITE;
/*!40000 ALTER TABLE `personal_tasks` DISABLE KEYS */;
/*!40000 ALTER TABLE `personal_tasks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `push_subscriptions`
--

DROP TABLE IF EXISTS `push_subscriptions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `push_subscriptions` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `endpoint` varchar(700) NOT NULL,
  `p256dh` varchar(255) NOT NULL,
  `auth` varchar(255) NOT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_endpoint` (`user_id`,`endpoint`(255)),
  KEY `idx_push_user` (`user_id`),
  CONSTRAINT `fk_push_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `push_subscriptions`
--

LOCK TABLES `push_subscriptions` WRITE;
/*!40000 ALTER TABLE `push_subscriptions` DISABLE KEYS */;
INSERT INTO `push_subscriptions` VALUES ('09c28361-4799-4b3f-b73e-34b9caa5a795','6e3616c0-0d8e-4c03-b063-7e7818baf06c','https://wns2-pn1p.notify.windows.com/w/?token=BQYAAAC74t1XzqNL7qxP6uV%2bNdmSfbxNZm2Pi0AgsuiHwjLWQdN2Fp6fDST4tjEZCmc5U%2fKrzp47jb3EWhU98rwCn91ckQ979fLGSvjM3RLtbNQo2%2b2Of3jKVjV26ZOp7WafbLQm06TnKcLJ2RvTY5dxRoOdjiPI35P%2bSIdEqfSTuojjAXmgTS98on%2bcUDqsB92WKa2%2fhO5hLtxXoZ4EXkmAL5BH85qN0%2bvJaH%2bavcDLq9a7aBKWPjAr8f%2bh4sjOJrTa1q3M05U9jYvJtpCzb%2fxbgRnCIy6Md%2fYTpt%2bSZrony8sQm%2bIeEW9kZpAN2qpKj7z5s5vcJlorX4g7G2Djp7sMdQ2A','BATwpdMix6ksWoLLsFyFOdZ9tEWIn9ZzGAOGXMzU5iWsv-PFfLRtQAa_8DqYcdkfgtw2l1d9KzHEGCX5IhpmmDw','rf-qFjsC46P4yc5xIHFVWQ','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0','2026-12-14 15:37:39','2026-12-14 15:37:39');
/*!40000 ALTER TABLE `push_subscriptions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `recurring_rules`
--

DROP TABLE IF EXISTS `recurring_rules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `recurring_rules` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `frequency` enum('WEEKLY') NOT NULL DEFAULT 'WEEKLY',
  `days_of_week` json NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_rules_user_dates` (`user_id`,`start_date`,`end_date`),
  CONSTRAINT `fk_rule_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `recurring_rules`
--

LOCK TABLES `recurring_rules` WRITE;
/*!40000 ALTER TABLE `recurring_rules` DISABLE KEYS */;
INSERT INTO `recurring_rules` VALUES ('04b6a421-c1e2-4244-92ec-1add0f2db60c','6e3616c0-0d8e-4c03-b063-7e7818baf06c','WEEKLY','[1, 2, 3, 4]','2026-12-14',NULL,'2026-12-14 16:12:40','2026-12-14 16:12:40'),('0d4c988d-6225-482d-8c56-1cf3e7c4df5c','6e3616c0-0d8e-4c03-b063-7e7818baf06c','WEEKLY','[0, 1, 2, 3, 4, 5, 6]','2026-12-14',NULL,'2026-12-14 15:40:52','2026-12-14 15:40:52'),('664e5332-3778-48c7-b439-3f7820e07227','6e3616c0-0d8e-4c03-b063-7e7818baf06c','WEEKLY','[0, 1, 2, 3, 4, 5, 6]','2026-12-14',NULL,'2026-12-14 15:35:02','2026-12-14 15:35:02'),('9d74b2ac-53e7-4342-849f-a500ee60dab8','6e3616c0-0d8e-4c03-b063-7e7818baf06c','WEEKLY','[0, 1, 2, 3, 4, 5, 6]','2026-12-13',NULL,'2026-12-14 15:32:07','2026-12-14 15:32:07');
/*!40000 ALTER TABLE `recurring_rules` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `schema_migrations`
--

DROP TABLE IF EXISTS `schema_migrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `schema_migrations` (
  `version` varchar(64) NOT NULL,
  `applied_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `schema_migrations`
--

LOCK TABLES `schema_migrations` WRITE;
/*!40000 ALTER TABLE `schema_migrations` DISABLE KEYS */;
INSERT INTO `schema_migrations` VALUES ('001_initial_schema.sql','2026-12-14 11:31:00'),('002_personal_tasks_and_celebration.sql','2026-12-15 05:13:41'),('003_monthly_tasks_and_push_defaults.sql','2026-12-15 08:27:12');
/*!40000 ALTER TABLE `schema_migrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sent_notifications`
--

DROP TABLE IF EXISTS `sent_notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sent_notifications` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `task_id` char(36) NOT NULL,
  `occurrence_date` date NOT NULL,
  `notification_type` varchar(40) NOT NULL,
  `schedule_signature` varchar(40) NOT NULL,
  `sent_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sent_notif` (`user_id`,`task_id`,`occurrence_date`,`notification_type`,`schedule_signature`),
  KEY `idx_sent_user_date` (`user_id`,`occurrence_date`),
  KEY `fk_sent_task` (`task_id`),
  CONSTRAINT `fk_sent_task` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sent_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sent_notifications`
--

LOCK TABLES `sent_notifications` WRITE;
/*!40000 ALTER TABLE `sent_notifications` DISABLE KEYS */;
INSERT INTO `sent_notifications` VALUES ('1ea3cacd-711a-4fec-860d-515b0d38c940','6e3616c0-0d8e-4c03-b063-7e7818baf06c','397bb43d-0895-4bb5-b419-d387b93ce43d','2026-12-14','before_start','21:30-22:00','2026-12-14 15:55:05'),('1f39020e-81de-4f58-9107-b986d2226717','6e3616c0-0d8e-4c03-b063-7e7818baf06c','edc70245-ec70-43a9-b174-41b052a5120c','2026-12-14','before_start','21:15-22:30','2026-12-14 15:41:04'),('2deadff2-12ae-4fe6-ac95-97ce864776b3','6e3616c0-0d8e-4c03-b063-7e7818baf06c','edc70245-ec70-43a9-b174-41b052a5120c','2026-12-14','session_start','21:15-22:30','2026-12-14 15:45:04'),('75e11cba-5f14-41f9-a3bd-a9b30fd8e545','6e3616c0-0d8e-4c03-b063-7e7818baf06c','97cbb388-fd47-4794-88dd-a160d2ed82e6','2026-12-15','session_ending','09:30-10:45','2026-12-15 05:05:07'),('e7743e4b-b261-40ec-8882-5cd229fda9bb','6e3616c0-0d8e-4c03-b063-7e7818baf06c','97cbb388-fd47-4794-88dd-a160d2ed82e6','2026-12-15','session_end','09:30-10:45','2026-12-15 05:15:07');
/*!40000 ALTER TABLE `sent_notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `system_config`
--

DROP TABLE IF EXISTS `system_config`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `system_config` (
  `config_key` varchar(100) NOT NULL,
  `config_value` text NOT NULL,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`config_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `system_config`
--

LOCK TABLES `system_config` WRITE;
/*!40000 ALTER TABLE `system_config` DISABLE KEYS */;
INSERT INTO `system_config` VALUES ('vapid_private_key','zoR18TgFf0o8ZsPP2yiNYpONlC3aKEuJ_4RI-IFPWnI','2026-12-14 11:33:50'),('vapid_public_key','BJvzMRHZht7qDTto4R04BvvwWZ2oY5BAbbcP_T_wwbGRCa1_rXtvAVQsp9l8pd7L6WRzQR7e8p6QBnV0VrEHWmM','2026-12-14 11:33:50');
/*!40000 ALTER TABLE `system_config` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `task_categories`
--

DROP TABLE IF EXISTS `task_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `task_categories` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `name` varchar(80) NOT NULL,
  `color` varchar(20) NOT NULL,
  `kind` enum('work','lunch','break') NOT NULL DEFAULT 'work',
  `is_default` tinyint(1) NOT NULL DEFAULT '0',
  `sort_order` int NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_category_name` (`user_id`,`name`),
  KEY `idx_categories_user` (`user_id`),
  CONSTRAINT `fk_category_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `task_categories`
--

LOCK TABLES `task_categories` WRITE;
/*!40000 ALTER TABLE `task_categories` DISABLE KEYS */;
INSERT INTO `task_categories` VALUES ('52577718-6b20-4c62-a83d-58869537fc20','6e3616c0-0d8e-4c03-b063-7e7818baf06c','Exams','#FDA4AF','work',1,4,'2026-12-14 15:24:06','2026-12-14 15:24:06'),('714e4c63-2562-4c73-8959-c8ffa3f30c7c','6e3616c0-0d8e-4c03-b063-7e7818baf06c','Study','#93C5FD','work',1,0,'2026-12-14 15:24:06','2026-12-14 15:24:06'),('97b6407e-07cb-4b7e-8c28-c273762ce0fc','6e3616c0-0d8e-4c03-b063-7e7818baf06c','Lunch','#FDE68A','lunch',1,6,'2026-12-14 15:24:06','2026-12-14 15:24:06'),('a2e5ca79-596e-43ef-8493-60f9d969577d','6e3616c0-0d8e-4c03-b063-7e7818baf06c','Assignments','#F9A8D4','work',1,2,'2026-12-14 15:24:06','2026-12-14 15:24:06'),('b392e248-9848-4531-a8da-14c23f66b15f','6e3616c0-0d8e-4c03-b063-7e7818baf06c','Revision','#C4B5FD','work',1,3,'2026-12-14 15:24:06','2026-12-14 15:24:06'),('b8f2f00c-5a86-412f-bcc5-a3dfa2703c8d','6e3616c0-0d8e-4c03-b063-7e7818baf06c','Coding','#7DD3FC','work',1,1,'2026-12-14 15:24:06','2026-12-14 15:24:06'),('cd30c4bf-a39c-4fe3-97d7-c4afda321034','6e3616c0-0d8e-4c03-b063-7e7818baf06c','Personal','#86EFAC','work',1,5,'2026-12-14 15:24:06','2026-12-14 15:24:06'),('d3743e90-c97f-41a1-9521-15c04dd52e1c','6e3616c0-0d8e-4c03-b063-7e7818baf06c','Other','#CBD5E1','work',1,8,'2026-12-14 15:24:06','2026-12-14 15:24:06'),('de5b6d72-2ab3-4a46-82df-de5e04ccee7c','6e3616c0-0d8e-4c03-b063-7e7818baf06c','Break','#FED7AA','break',1,7,'2026-12-14 15:24:06','2026-12-14 15:24:06');
/*!40000 ALTER TABLE `task_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `task_occurrence_completions`
--

DROP TABLE IF EXISTS `task_occurrence_completions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `task_occurrence_completions` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `task_id` char(36) NOT NULL,
  `occurrence_date` date NOT NULL,
  `completed` tinyint(1) NOT NULL DEFAULT '1',
  `completed_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_task_occurrence` (`task_id`,`occurrence_date`),
  KEY `idx_completions_user_date` (`user_id`,`occurrence_date`),
  CONSTRAINT `fk_comp_task` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_comp_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `task_occurrence_completions`
--

LOCK TABLES `task_occurrence_completions` WRITE;
/*!40000 ALTER TABLE `task_occurrence_completions` DISABLE KEYS */;
INSERT INTO `task_occurrence_completions` VALUES ('07ed3a0d-2d0b-432a-930a-e73f004fd86f','6e3616c0-0d8e-4c03-b063-7e7818baf06c','edc70245-ec70-43a9-b174-41b052a5120c','2026-12-15',1,'2026-12-15 09:10:10','2026-12-14 15:43:47','2026-12-15 09:10:10'),('2fbb082a-daf8-4cfd-ad45-8156deb8b293','6e3616c0-0d8e-4c03-b063-7e7818baf06c','edc70245-ec70-43a9-b174-41b052a5120c','2026-12-16',1,'2026-12-15 09:10:30','2026-12-15 09:10:20','2026-12-15 09:10:30'),('40846ef5-9d6c-4ad5-beb1-f57c7010f845','6e3616c0-0d8e-4c03-b063-7e7818baf06c','e7ea6d0e-d4ba-48be-bcd4-fe4b9b0c583c','2026-12-17',1,'2026-12-15 09:25:41','2026-12-15 09:25:41','2026-12-15 09:25:41'),('42690bd2-2880-46cb-8cb2-f5b55b260207','6e3616c0-0d8e-4c03-b063-7e7818baf06c','03f65b85-af87-4f4e-ab8a-562ff543b69c','2026-12-15',1,'2026-12-15 09:09:57','2026-12-14 16:18:21','2026-12-15 09:09:57'),('4acc10d9-dfd2-47b9-8f3c-77a834b94cec','6e3616c0-0d8e-4c03-b063-7e7818baf06c','45787338-2f85-4432-bf26-b8e997442489','2026-12-14',1,'2026-12-14 16:14:33','2026-12-14 15:43:54','2026-12-14 16:14:33'),('6ab2d643-1e43-483e-a6a0-a3e9109e055d','6e3616c0-0d8e-4c03-b063-7e7818baf06c','edc70245-ec70-43a9-b174-41b052a5120c','2026-12-17',1,'2026-12-15 09:25:38','2026-12-15 09:25:38','2026-12-15 09:25:38'),('7d38c873-bd1a-4b29-a22f-80f1aa2fbe28','6e3616c0-0d8e-4c03-b063-7e7818baf06c','97cbb388-fd47-4794-88dd-a160d2ed82e6','2026-12-17',1,'2026-12-15 09:25:23','2026-12-15 09:25:23','2026-12-15 09:25:23'),('8528631b-d805-44ae-8fb3-6c8c4858b93a','6e3616c0-0d8e-4c03-b063-7e7818baf06c','edc70245-ec70-43a9-b174-41b052a5120c','2026-12-14',1,'2026-12-14 16:14:38','2026-12-14 15:40:58','2026-12-14 16:14:38'),('9d9eaad4-a67e-4926-a10c-7a14153c3f14','6e3616c0-0d8e-4c03-b063-7e7818baf06c','97cbb388-fd47-4794-88dd-a160d2ed82e6','2026-12-14',0,NULL,'2026-12-14 16:14:30','2026-12-15 05:18:44'),('aec73f1b-6635-4cf8-8287-0e396dde47d3','6e3616c0-0d8e-4c03-b063-7e7818baf06c','03f65b85-af87-4f4e-ab8a-562ff543b69c','2026-12-16',0,NULL,'2026-12-14 15:32:13','2026-12-14 15:32:17'),('b6ad070c-b94e-431a-858e-5a84ea4151bb','6e3616c0-0d8e-4c03-b063-7e7818baf06c','e7ea6d0e-d4ba-48be-bcd4-fe4b9b0c583c','2026-12-15',1,'2026-12-15 05:19:34','2026-12-15 05:19:00','2026-12-15 05:19:34'),('b887133e-ed01-4d33-a5ca-8718b486f36b','6e3616c0-0d8e-4c03-b063-7e7818baf06c','03f65b85-af87-4f4e-ab8a-562ff543b69c','2026-12-17',1,'2026-12-15 09:25:14','2026-12-15 09:25:14','2026-12-15 09:25:14'),('bd559850-e6a7-4594-b982-e79983540e5b','6e3616c0-0d8e-4c03-b063-7e7818baf06c','03f65b85-af87-4f4e-ab8a-562ff543b69c','2026-12-14',1,'2026-12-14 16:14:24','2026-12-14 15:44:00','2026-12-14 16:14:24'),('d846121c-b112-4b8a-a1da-9068e34d3bdb','6e3616c0-0d8e-4c03-b063-7e7818baf06c','97cbb388-fd47-4794-88dd-a160d2ed82e6','2026-12-15',1,'2026-12-15 05:19:32','2026-12-14 16:18:17','2026-12-15 05:19:32'),('f2eb6bf0-f7ae-432a-8048-1234e2adc46b','6e3616c0-0d8e-4c03-b063-7e7818baf06c','397bb43d-0895-4bb5-b419-d387b93ce43d','2026-12-14',1,'2026-12-14 16:14:40','2026-12-14 15:48:44','2026-12-14 16:14:40');
/*!40000 ALTER TABLE `task_occurrence_completions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tasks`
--

DROP TABLE IF EXISTS `tasks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tasks` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `category_id` char(36) DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `description` text,
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  `color` varchar(20) NOT NULL DEFAULT '#A5D8FF',
  `session_kind` enum('work','lunch','break') NOT NULL DEFAULT 'work',
  `reminder_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `reminder_minutes_before` int NOT NULL DEFAULT '5',
  `is_recurring` tinyint(1) NOT NULL DEFAULT '0',
  `recurrence_rule_id` char(36) DEFAULT NULL,
  `recurrence_parent_date` date DEFAULT NULL,
  `is_deleted_occurrence` tinyint(1) NOT NULL DEFAULT '0',
  `allow_overlap` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_tasks_user_dates` (`user_id`,`start_date`,`end_date`),
  KEY `idx_tasks_user_recurring` (`user_id`,`is_recurring`,`recurrence_rule_id`),
  KEY `idx_tasks_parent_date` (`recurrence_rule_id`,`recurrence_parent_date`),
  KEY `fk_task_category` (`category_id`),
  CONSTRAINT `fk_task_category` FOREIGN KEY (`category_id`) REFERENCES `task_categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_task_rule` FOREIGN KEY (`recurrence_rule_id`) REFERENCES `recurring_rules` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_task_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tasks`
--

LOCK TABLES `tasks` WRITE;
/*!40000 ALTER TABLE `tasks` DISABLE KEYS */;
INSERT INTO `tasks` VALUES ('021e53df-e31b-4b9f-9cb9-bc14e3213812','6e3616c0-0d8e-4c03-b063-7e7818baf06c','714e4c63-2562-4c73-8959-c8ffa3f30c7c','Dsa practice','cover arrays','2026-12-16','2026-12-16','08:00:00','09:30:00','#93C5FD','work',1,5,0,'9d74b2ac-53e7-4342-849f-a500ee60dab8','2026-12-16',1,0,'2026-12-14 15:32:53','2026-12-15 08:07:18'),('03f65b85-af87-4f4e-ab8a-562ff543b69c','6e3616c0-0d8e-4c03-b063-7e7818baf06c','714e4c63-2562-4c73-8959-c8ffa3f30c7c','Dsa practice','cover arrays','2026-12-13','2026-12-13','08:00:00','09:00:00','#93C5FD','work',1,5,1,'9d74b2ac-53e7-4342-849f-a500ee60dab8',NULL,0,0,'2026-12-14 15:32:07','2026-12-14 15:32:07'),('397bb43d-0895-4bb5-b419-d387b93ce43d','6e3616c0-0d8e-4c03-b063-7e7818baf06c','cd30c4bf-a39c-4fe3-97d7-c4afda321034','call to father','want to call father','2026-12-14','2026-12-14','21:30:00','22:00:00','#86EFAC','work',1,5,0,NULL,NULL,0,1,'2026-12-14 15:45:48','2026-12-14 15:48:20'),('45787338-2f85-4432-bf26-b8e997442489','6e3616c0-0d8e-4c03-b063-7e7818baf06c','97b6407e-07cb-4b7e-8c28-c273762ce0fc','Lunch Break',NULL,'2026-12-14','2026-12-14','12:00:00','15:00:00','#FDE68A','lunch',1,5,0,'664e5332-3778-48c7-b439-3f7820e07227','2026-12-14',0,0,'2026-12-14 15:35:15','2026-12-14 16:12:48'),('8c9592a5-b97b-4ecb-ab21-e3b53fd410ee','6e3616c0-0d8e-4c03-b063-7e7818baf06c','97b6407e-07cb-4b7e-8c28-c273762ce0fc','Lunch Break',NULL,'2026-12-13','2026-12-13','12:00:00','13:00:00','#FDE68A','lunch',1,5,0,NULL,NULL,0,0,'2026-12-14 15:35:38','2026-12-14 15:35:38'),('908b743e-b3aa-4459-a6d2-e4a8b847001e','6e3616c0-0d8e-4c03-b063-7e7818baf06c','714e4c63-2562-4c73-8959-c8ffa3f30c7c','sql practice',NULL,'2026-12-14','2026-12-14','21:15:00','22:30:00','#93C5FD','work',1,5,0,'0d4c988d-6225-482d-8c56-1cf3e7c4df5c','2026-12-14',1,0,'2026-12-14 16:16:59','2026-12-14 16:16:59'),('97cbb388-fd47-4794-88dd-a160d2ed82e6','6e3616c0-0d8e-4c03-b063-7e7818baf06c','714e4c63-2562-4c73-8959-c8ffa3f30c7c','dsa',NULL,'2026-12-14','2026-12-14','09:30:00','10:45:00','#93C5FD','work',1,5,1,'04b6a421-c1e2-4244-92ec-1add0f2db60c',NULL,0,0,'2026-12-14 16:12:40','2026-12-14 16:12:40'),('c74dac6f-5d3e-445a-b922-fabc00f61292','6e3616c0-0d8e-4c03-b063-7e7818baf06c','714e4c63-2562-4c73-8959-c8ffa3f30c7c','DSA','Notes writing','2026-12-13','2026-12-13','21:00:00','22:00:00','#93C5FD','work',1,5,0,NULL,NULL,0,0,'2026-12-14 15:26:12','2026-12-14 15:26:12'),('dc88ff56-f5e8-463f-952d-605cc49fb42c','6e3616c0-0d8e-4c03-b063-7e7818baf06c','714e4c63-2562-4c73-8959-c8ffa3f30c7c','full stack revisiom',NULL,'2026-08-01','2026-08-01','09:00:00','10:00:00','#93C5FD','work',1,5,0,NULL,NULL,0,0,'2026-12-15 05:25:05','2026-12-15 05:25:05'),('e7ea6d0e-d4ba-48be-bcd4-fe4b9b0c583c','6e3616c0-0d8e-4c03-b063-7e7818baf06c','97b6407e-07cb-4b7e-8c28-c273762ce0fc','Lunch Break',NULL,'2026-12-14','2026-12-14','12:00:00','13:00:00','#FDE68A','lunch',1,5,1,'664e5332-3778-48c7-b439-3f7820e07227',NULL,0,0,'2026-12-14 15:34:36','2026-12-14 15:35:02'),('edc70245-ec70-43a9-b174-41b052a5120c','6e3616c0-0d8e-4c03-b063-7e7818baf06c','714e4c63-2562-4c73-8959-c8ffa3f30c7c','sql practice',NULL,'2026-12-14','2026-12-14','21:15:00','22:30:00','#93C5FD','work',1,5,1,'0d4c988d-6225-482d-8c56-1cf3e7c4df5c',NULL,0,1,'2026-12-14 15:40:52','2026-12-14 15:40:52'),('ef5c0c8e-3cf1-444a-8b15-60a952e018bd','6e3616c0-0d8e-4c03-b063-7e7818baf06c','714e4c63-2562-4c73-8959-c8ffa3f30c7c','Dsa practice','cover arrays','2026-12-13','2026-12-13','08:00:00','09:30:00','#93C5FD','work',1,5,0,'9d74b2ac-53e7-4342-849f-a500ee60dab8','2026-12-13',0,0,'2026-12-14 15:34:09','2026-12-14 15:34:09');
/*!40000 ALTER TABLE `tasks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_profiles`
--

DROP TABLE IF EXISTS `user_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_profiles` (
  `user_id` char(36) NOT NULL,
  `display_name` varchar(120) NOT NULL,
  `study_goal` varchar(255) DEFAULT NULL,
  `avatar_theme` varchar(40) NOT NULL DEFAULT 'bell',
  `timezone` varchar(80) NOT NULL DEFAULT 'UTC',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `celebration_char_index` int NOT NULL DEFAULT '0',
  `celebration_char_order` json DEFAULT NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_profile_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_profiles`
--

LOCK TABLES `user_profiles` WRITE;
/*!40000 ALTER TABLE `user_profiles` DISABLE KEYS */;
INSERT INTO `user_profiles` VALUES ('6e3616c0-0d8e-4c03-b063-7e7818baf06c','Gurijala Aswitha',NULL,'bell','Asia/Calcutta','2026-12-14 15:24:05','2026-12-15 09:25:41',3,'[\"dorami\", \"doraemon\", \"nobita\", \"shizuka\", \"gian\", \"suneo\"]');
/*!40000 ALTER TABLE `user_profiles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` char(36) NOT NULL,
  `email` varchar(255) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES ('6e3616c0-0d8e-4c03-b063-7e7818baf06c','aswithagurijala@gmail.com','$2a$10$gSkBh4umREpilPIjX1n4PeVt.B8G9lbeL1UgMEVJgUX7H/PCSswzC','2026-12-14 15:24:05','2026-12-14 15:24:05');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-15 15:41:39
