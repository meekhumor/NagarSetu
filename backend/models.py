from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID
from datetime import datetime


class IssueCreate(BaseModel):
    user_id: str
    device_lat: Optional[float] = None
    device_lon: Optional[float] = None


class XAIStep(BaseModel):
    label: str
    value: float
    multiplier: Optional[float] = None


class IssueOut(BaseModel):
    id: UUID
    user_id: UUID
    image_url: str
    lat: Optional[float]
    lon: Optional[float]
    location_source: Optional[str]
    ward: Optional[str]
    level1: Optional[str]
    level2: Optional[str]
    confidence: Optional[float]
    local_confidence: Optional[float]
    classifier_source: Optional[str]
    base_severity: Optional[str]
    severity_score: Optional[float]
    priority_tier: Optional[str]
    xai_breakdown: Optional[list]
    infrastructure_nearby: Optional[list]
    visible_landmarks: Optional[str]
    confirmation_count: int = 0
    status: str
    complaint_json: Optional[dict]
    resolution_url: Optional[str]
    user_description: Optional[str]
    ai_description: Optional[str]
    created_at: datetime
    updated_at: datetime
    points_earned: Optional[int] = None
    badges_unlocked: Optional[list[str]] = None


class ComplaintOut(BaseModel):
    issue_id: UUID
    subject_line: str
    complaint_body_english: str
    complaint_body_marathi: str
    department: str
    bmc_category: str
    escalation_target: str
    suggested_sla: str


class ResolveOut(BaseModel):
    verdict: str
    ai_reason: str
    new_status: str
    points_earned: int
    badges_unlocked: list[str]


class ClusterOut(BaseModel):
    cluster_label: int
    centroid_lat: float
    centroid_lon: float
    issue_count: int
    dominant_type: str
    aggregate_score: float


class PredictionOut(BaseModel):
    ward: str
    predicted_count: int
    predicted_tier: str
    feature_importances: dict


class LeaderboardEntry(BaseModel):
    user_id: UUID
    display_name: str
    total_points: int
    top_badges: list[str]
    rank: int


class UserStats(BaseModel):
    user_id: UUID
    total_points: int
    rank: int
    badges: list[dict]
    issues_submitted: int
    confirmations: int
    issues_submitted: int
    confirmations: int
    resolutions: int


class ProfileUpdate(BaseModel):
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None


class ProfileOut(BaseModel):
    id: UUID
    role: str
    ward: Optional[str]
    display_name: Optional[str]
    phone: Optional[str]
    avatar_url: Optional[str]
    total_points: int
    created_at: datetime
    updated_at: datetime
