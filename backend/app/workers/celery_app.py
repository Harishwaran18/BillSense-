from celery import Celery
from celery.schedules import crontab

from app.config import settings

celery_app = Celery("billsense", broker=settings.redis_url, backend=settings.redis_url)
celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    task_default_queue="billsense",
    beat_schedule={
        "daily-monitoring-scan": {
            "task": "app.workers.tasks.scan_monitoring",
            "schedule": crontab(hour=6, minute=0),
        }
    },
)
celery_app.autodiscover_tasks(["app.workers"])
