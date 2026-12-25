CREATE TABLE "goals" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"title" text NOT NULL,
	"category" text DEFAULT 'Custom' NOT NULL,
	"target_value" integer NOT NULL,
	"current_value" integer DEFAULT 0 NOT NULL,
	"unit" text DEFAULT 'units' NOT NULL,
	"deadline" text,
	"auto_track" boolean DEFAULT false NOT NULL,
	"subject_id" integer,
	"status" text DEFAULT 'Active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learning_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"subject_id" integer NOT NULL,
	"topic_id" integer,
	"session_date" text NOT NULL,
	"learning_day_number" integer DEFAULT 1 NOT NULL,
	"topic_name" text NOT NULL,
	"subtopics" text DEFAULT '',
	"description" text DEFAULT '',
	"start_time" text DEFAULT '09:00',
	"duration_minutes" integer NOT NULL,
	"problems_solved" integer DEFAULT 0 NOT NULL,
	"difficulty" text DEFAULT 'Medium' NOT NULL,
	"understanding" text DEFAULT 'Intermediate' NOT NULL,
	"status" text DEFAULT 'Completed' NOT NULL,
	"personal_notes" text DEFAULT '',
	"improvement_notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "revision_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"revision_id" integer NOT NULL,
	"revised_date" text NOT NULL,
	"confidence" text DEFAULT 'Good' NOT NULL,
	"notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "revisions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"subject_id" integer NOT NULL,
	"topic_id" integer,
	"topic_name" text NOT NULL,
	"scheduled_date" text NOT NULL,
	"status" text DEFAULT 'Pending' NOT NULL,
	"revision_count" integer DEFAULT 0 NOT NULL,
	"last_revised_date" text,
	"notes" text DEFAULT '',
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '',
	"color" text DEFAULT '#5B7CFA' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "topics" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"subject_id" integer NOT NULL,
	"name" text NOT NULL,
	"status" text DEFAULT 'Not Started' NOT NULL,
	"difficulty" text DEFAULT 'Medium' NOT NULL,
	"understanding" text DEFAULT 'Beginner' NOT NULL,
	"notes" text DEFAULT '',
	"completed_at" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"uid" text NOT NULL,
	"email" text NOT NULL,
	"display_name" text DEFAULT '',
	"daily_study_target_minutes" integer DEFAULT 180 NOT NULL,
	"daily_problems_target" integer DEFAULT 5 NOT NULL,
	"theme_preference" text DEFAULT 'dark' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_uid_unique" UNIQUE("uid")
);
--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_sessions" ADD CONSTRAINT "learning_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_sessions" ADD CONSTRAINT "learning_sessions_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_sessions" ADD CONSTRAINT "learning_sessions_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revision_logs" ADD CONSTRAINT "revision_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revision_logs" ADD CONSTRAINT "revision_logs_revision_id_revisions_id_fk" FOREIGN KEY ("revision_id") REFERENCES "public"."revisions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revisions" ADD CONSTRAINT "revisions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revisions" ADD CONSTRAINT "revisions_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revisions" ADD CONSTRAINT "revisions_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topics" ADD CONSTRAINT "topics_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topics" ADD CONSTRAINT "topics_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "goals_user_id_idx" ON "goals" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "goals_subject_id_idx" ON "goals" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "learning_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_user_date_idx" ON "learning_sessions" USING btree ("user_id","session_date");--> statement-breakpoint
CREATE INDEX "sessions_subject_id_idx" ON "learning_sessions" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "sessions_topic_id_idx" ON "learning_sessions" USING btree ("topic_id");--> statement-breakpoint
CREATE INDEX "revision_logs_revision_id_idx" ON "revision_logs" USING btree ("revision_id");--> statement-breakpoint
CREATE INDEX "revision_logs_user_id_idx" ON "revision_logs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "revisions_user_id_idx" ON "revisions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "revisions_scheduled_idx" ON "revisions" USING btree ("user_id","scheduled_date");--> statement-breakpoint
CREATE INDEX "revisions_subject_id_idx" ON "revisions" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "revisions_topic_id_idx" ON "revisions" USING btree ("topic_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_user_name_idx" ON "subjects" USING btree ("user_id","name");--> statement-breakpoint
CREATE INDEX "subjects_user_id_idx" ON "subjects" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "topics_user_id_idx" ON "topics" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "topics_subject_id_idx" ON "topics" USING btree ("subject_id");