using UnityEngine;
using UnityEngine.InputSystem;

namespace Lanternfall.View
{
    /// <summary>Angled isometric-style RTS camera: pan with arrows, screen edges or middle-drag; zoom with the wheel.</summary>
    public class CameraRig : MonoBehaviour
    {
        public Camera cam;
        public Vector2 focus;            // map coordinates the camera looks at
        public float dist = 34, minDist = 14, maxDist = 78;
        public float pitch = 52, yaw = -45;
        public float shake;
        public bool edgeScroll = true;
        Vector2 midStart; Vector2 focusStart; bool midDrag;
        float targetDist = 34;
        MapView map;

        public void Init(Camera c, MapView m) { cam = c; map = m; targetDist = dist; }

        public void CenterOn(float x, float y) { focus = new Vector2(x, y); }

        /// <summary>Unit vectors in map space for screen right and screen up.</summary>
        public Vector2 ScreenRight => new Vector2(0.7071f, -0.7071f);
        public Vector2 ScreenUp => new Vector2(-0.7071f, -0.7071f);

        public void Tick(float dt, bool allowInput)
        {
            var kb = Keyboard.current; var mouse = Mouse.current;
            if (allowInput && kb != null && mouse != null)
            {
                float pan = dist * 1.1f * dt;
                Vector2 d = Vector2.zero;
                if (kb.leftArrowKey.isPressed) d -= ScreenRight; if (kb.rightArrowKey.isPressed) d += ScreenRight;
                if (kb.upArrowKey.isPressed) d += ScreenUp; if (kb.downArrowKey.isPressed) d -= ScreenUp;
                var mp = mouse.position.ReadValue();
                if (edgeScroll && Application.isFocused && !midDrag)
                {
                    const float m = 6;
                    if (mp.x >= 0 && mp.y >= 0 && mp.x <= Screen.width && mp.y <= Screen.height)
                    {
                        if (mp.x < m) d -= ScreenRight; if (mp.x > Screen.width - m) d += ScreenRight;
                        if (mp.y < m) d -= ScreenUp; if (mp.y > Screen.height - m) d += ScreenUp;
                    }
                }
                focus += d * pan;
                float wheel = mouse.scroll.ReadValue().y;
                if (Mathf.Abs(wheel) > 0.01f) targetDist = Mathf.Clamp(targetDist * (wheel > 0 ? 1 / 1.15f : 1.15f), minDist, maxDist);
                if (mouse.middleButton.wasPressedThisFrame) { midDrag = true; midStart = mp; focusStart = focus; }
                if (!mouse.middleButton.isPressed) midDrag = false;
                if (midDrag)
                {
                    var delta = (mp - midStart) / Screen.height * dist * 1.25f;
                    focus = focusStart - ScreenRight * delta.x - ScreenUp * delta.y * 1.3f;
                }
            }
            dist = Mathf.Lerp(dist, targetDist, 1 - Mathf.Exp(-dt * 10));
            focus.x = Mathf.Clamp(focus.x, 4, Sim.MapGen.N - 4); focus.y = Mathf.Clamp(focus.y, 4, Sim.MapGen.N - 4);
            Apply();
        }

        public void Apply()
        {
            float gy = map != null ? Mathf.Max(0, map.GroundY(focus.x, focus.y)) : 0;
            var rot = Quaternion.Euler(pitch, yaw, 0);
            var target = Iso.W(focus.x, focus.y, gy);
            var pos = target - rot * Vector3.forward * dist;
            if (shake > 0.05f) pos += Random.insideUnitSphere * shake * 0.05f;
            cam.transform.SetPositionAndRotation(pos, rot);
        }

        /// <summary>Screen point to map coordinates on the ground (height 0 plane, refined once against terrain).</summary>
        public Vector2 ScreenToMap(Vector2 sp)
        {
            var ray = cam.ScreenPointToRay(sp);
            float h = 0;
            Vector2 m = Vector2.zero;
            for (int k = 0; k < 2; k++)
            {
                var plane = new Plane(Vector3.up, new Vector3(0, h, 0));
                if (!plane.Raycast(ray, out float t)) return focus;
                var w = ray.GetPoint(t); m = Iso.ToMap(w);
                if (map != null) h = Mathf.Max(MapView.WaterY, map.GroundY(m.x, m.y));
            }
            return m;
        }
        public Vector2 WorldToScreen(Vector3 w) { var s = cam.WorldToScreenPoint(w); return s.z < 0 ? new Vector2(-9999, -9999) : new Vector2(s.x, s.y); }
    }
}
