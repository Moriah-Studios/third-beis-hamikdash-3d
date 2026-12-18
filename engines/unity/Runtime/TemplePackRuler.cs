// SPDX-License-Identifier: GPL-3.0-or-later
// A two-point ruler. It keeps its points in the space of the Temple, so the number of amos stays the same when the
// length of the amah changes, and the length in meters follows it.

using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace ThirdBeisHaMikdash.EnginePack
{
    [AddComponentMenu("")]
    public sealed class TemplePackRuler : MonoBehaviour
    {
        private const float MaxRayMeters = 2500f;
        private const float MaxDetailMeters = 16f; // objects up to this size are hit by their box
        private static readonly Color Gold = new Color(0.95f, 0.78f, 0.32f, 1f);

        /// <summary>A point was set, or the ruler was switched on or off.</summary>
        public event Action Changed;

        public bool IsActive { get; private set; }
        /// <summary>0, 1 or 2 points are set.</summary>
        public int PointCount { get; private set; }

        private TemplePackLoader _loader;
        private Camera _camera;
        private readonly Vector3[] _points = new Vector3[2]; // local to TempleRoot
        private readonly Transform[] _marks = new Transform[2];
        private LineRenderer _line;
        private LineRenderer _drop;
        private Material _material;
        private readonly RaycastHit[] _hits = new RaycastHit[32];
        private readonly List<Renderer> _renderers = new List<Renderer>();

        /// <summary>Straight, level and upright distance in amos.</summary>
        public Vector3 Amos
        {
            get
            {
                if (PointCount < 2) return Vector3.zero;
                Vector3 delta = (_points[1] - _points[0]) / _loader.AmahMeters;
                return new Vector3(delta.magnitude, new Vector2(delta.x, delta.z).magnitude, Mathf.Abs(delta.y));
            }
        }

        /// <summary>The length of one amah as the Temple stands now, in meters.</summary>
        public float ActiveAmahMeters => _loader != null ? _loader.AmahMeters * _loader.TempleScale : TemplePackLoader.DefaultAmahMeters;

        public void SetActive(bool active, TemplePackLoader loader, Camera view)
        {
            _loader = loader;
            _camera = view;
            IsActive = active;
            Clear();
        }

        public void Clear()
        {
            PointCount = 0;
            Draw();
            Changed?.Invoke();
        }

        /// <summary>Sets the next point where the ray meets the scene. A third point starts a new measurement.</summary>
        public bool PlacePoint(Ray ray)
        {
            if (!IsActive || _loader == null || _loader.CurrentEraRoot == null) return false;
            if (!TryHit(ray, out Vector3 point)) return false;
            if (PointCount == 2) PointCount = 0;
            _points[PointCount++] = _loader.TempleRoot.InverseTransformPoint(point);
            Draw();
            Changed?.Invoke();
            return true;
        }

        /// <summary>
        /// Walls, floors and steps have exact colliders. Vessels and furniture have none, so the box around a small
        /// object counts when it stands in front of the wall behind it.
        /// </summary>
        private bool TryHit(Ray ray, out Vector3 point)
        {
            float best = float.MaxValue;
            int count = Physics.RaycastNonAlloc(ray, _hits, MaxRayMeters, Physics.DefaultRaycastLayers, QueryTriggerInteraction.Ignore);
            for (int i = 0; i < count; i++)
            {
                if (_hits[i].collider is CharacterController) continue;
                best = Mathf.Min(best, _hits[i].distance);
            }

            _loader.TempleRoot.GetComponentsInChildren(false, _renderers);
            foreach (Renderer candidate in _renderers)
            {
                if (!(candidate is MeshRenderer) || !candidate.enabled) continue;
                Bounds box = candidate.bounds;
                if (box.size.magnitude > MaxDetailMeters || box.Contains(ray.origin)) continue;
                if (box.IntersectRay(ray, out float distance) && distance > 0f && distance < best) best = distance;
            }
            _renderers.Clear();

            if (best >= MaxRayMeters)
            {
                // Open ground outside the walls: the level of the Temple Mount.
                var ground = new Plane(Vector3.up, _loader.TempleRoot.position);
                if (!ground.Raycast(ray, out best) || best > MaxRayMeters)
                {
                    point = Vector3.zero;
                    return false;
                }
            }
            point = ray.GetPoint(best);
            return true;
        }

        private void Draw()
        {
            if (_line == null && PointCount > 0) Build();
            if (_line == null) return;
            for (int i = 0; i < 2; i++) _marks[i].gameObject.SetActive(IsActive && i < PointCount);
            _line.enabled = IsActive && PointCount == 2;
            _drop.enabled = _line.enabled && Amos.y > 0.05f && Amos.z > 0.05f;
            LateUpdate();
        }

        private void Build()
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Unlit");
            if (shader == null) shader = Shader.Find("Sprites/Default");
            _material = new Material(shader) { name = "RulerGold" };
            if (_material.HasProperty("_BaseColor")) _material.SetColor("_BaseColor", Gold);
            else _material.color = Gold;
            _line = NewLine("Measure");
            _drop = NewLine("LevelAndHeight");
            for (int i = 0; i < 2; i++)
            {
                GameObject mark = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                mark.name = $"Point{i + 1}";
                Destroy(mark.GetComponent<Collider>()); // it must not stop the next ray
                mark.transform.SetParent(transform, false);
                var draw = mark.GetComponent<MeshRenderer>();
                draw.sharedMaterial = _material;
                draw.shadowCastingMode = ShadowCastingMode.Off;
                draw.receiveShadows = false;
                _marks[i] = mark.transform;
            }
        }

        private LineRenderer NewLine(string lineName)
        {
            var host = new GameObject(lineName);
            host.transform.SetParent(transform, false);
            var line = host.AddComponent<LineRenderer>();
            line.sharedMaterial = _material;
            line.useWorldSpace = true;
            line.alignment = LineAlignment.View;
            line.numCapVertices = 3;
            line.shadowCastingMode = ShadowCastingMode.Off;
            line.receiveShadows = false;
            line.startColor = line.endColor = Gold;
            line.positionCount = 2;
            line.enabled = false;
            return line;
        }

        private void LateUpdate()
        {
            if (!IsActive || PointCount == 0 || _line == null || _loader == null) return;
            Transform space = _loader.TempleRoot;
            Vector3 a = space.TransformPoint(_points[0]);
            Vector3 b = space.TransformPoint(_points[PointCount - 1]);
            float widthA = ScreenWidth(a), widthB = ScreenWidth(b);
            _marks[0].position = a;
            _marks[0].localScale = Vector3.one * (widthA * 3.4f);
            if (PointCount < 2) return;

            _marks[1].position = b;
            _marks[1].localScale = Vector3.one * (widthB * 3.4f);
            _line.SetPosition(0, a);
            _line.SetPosition(1, b);
            _line.startWidth = widthA;
            _line.endWidth = widthB;

            // The level distance and the height, as a thin corner from the lower point.
            Vector3 low = a.y <= b.y ? a : b, high = a.y <= b.y ? b : a;
            _drop.positionCount = 3;
            _drop.SetPosition(0, low);
            _drop.SetPosition(1, new Vector3(high.x, low.y, high.z));
            _drop.SetPosition(2, high);
            _drop.startWidth = _drop.endWidth = Mathf.Min(widthA, widthB) * 0.45f;
        }

        /// <summary>About three pixels on a 1080 line screen, at any distance.</summary>
        private float ScreenWidth(Vector3 point)
        {
            if (_camera == null) return 0.02f;
            float distance = Vector3.Distance(_camera.transform.position, point);
            return Mathf.Clamp(distance * Mathf.Tan(_camera.fieldOfView * 0.5f * Mathf.Deg2Rad) * 0.006f, 0.004f, 3f);
        }

        private void OnDestroy()
        {
            if (_material != null) Destroy(_material);
        }
    }
}
