"""AI Avatar Provider Abstraction for Video Call Participants."""
from abc import ABC, abstractmethod
from typing import Dict, Any


class AIAvatarProvider(ABC):
    @abstractmethod
    def get_provider_type(self) -> str:
        pass

    @abstractmethod
    def get_visual_metadata(self, persona_name: str, role_title: str) -> Dict[str, Any]:
        pass


class AnimatedAvatarProvider(AIAvatarProvider):
    """High-quality SVG/Canvas animated digital human avatar."""
    def get_provider_type(self) -> str:
        return "AnimatedAvatarProvider"

    def get_visual_metadata(self, persona_name: str, role_title: str) -> Dict[str, Any]:
        avatar_color = "#3b82f6" if "HR" in role_title else "#6366f1"
        return {
            "provider": self.get_provider_type(),
            "persona_name": persona_name,
            "role_title": role_title,
            "primary_color": avatar_color,
            "features": {
                "lip_sync_audio_amplitude": True,
                "eye_blink_animation": True,
                "idle_head_tilt": True,
                "speaking_visualizer_rings": True
            }
        }


class VideoAvatarProvider(AIAvatarProvider):
    """Pre-rendered video participant feed."""
    def get_provider_type(self) -> str:
        return "VideoAvatarProvider"

    def get_visual_metadata(self, persona_name: str, role_title: str) -> Dict[str, Any]:
        return {
            "provider": self.get_provider_type(),
            "persona_name": persona_name,
            "role_title": role_title,
            "video_stream_url": f"https://hireos.ai/avatars/{persona_name.lower().split()[0]}.mp4",
            "features": {
                "video_loop": True,
                "seamless_transition": True
            }
        }


class RealtimeAvatarProvider(AIAvatarProvider):
    """Realtime digital human provider."""
    def get_provider_type(self) -> str:
        return "RealtimeAvatarProvider"

    def get_visual_metadata(self, persona_name: str, role_title: str) -> Dict[str, Any]:
        return {
            "provider": self.get_provider_type(),
            "persona_name": persona_name,
            "role_title": role_title,
            "webrtc_peer_connection": True,
            "features": {
                "realtime_lip_sync": True,
                "full_facial_expression": True
            }
        }


def get_avatar_provider(provider_type: str = "AnimatedAvatarProvider") -> AIAvatarProvider:
    if provider_type == "VideoAvatarProvider":
        return VideoAvatarProvider()
    elif provider_type == "RealtimeAvatarProvider":
        return RealtimeAvatarProvider()
    return AnimatedAvatarProvider()
