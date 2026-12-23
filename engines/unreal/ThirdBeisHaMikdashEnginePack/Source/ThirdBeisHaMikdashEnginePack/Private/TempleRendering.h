// SPDX-License-Identifier: MIT
#pragma once
#include <cmath>

// Shared with the SDK-free regression probe. glTF column-major arrays are also
// the memory layout of the transposed row-vector matrices used by Unreal.
namespace TempleRendering
{
constexpr float NoonLux = 105000.f;
constexpr float MoonLux = 0.24f;
constexpr float MinEV = -3.f;
constexpr float MaxEV = 20.f;
constexpr float DayBias = -0.35f;
constexpr double MaxSubStepCm = 14.;
constexpr double MaxRiseCm = 42.;
constexpr double MaxDropCm = 38.;

inline bool Supported(bool hit, bool wall, double normalZ, double rise)
{
    return hit && !wall && normalZ >= .55 && rise >= -MaxDropCm && rise <= MaxRiseCm;
}

// Old packs contain one coincident-endpoint pair per altar face. The
// exported unit cylinder is nearly a metre across instead of a thin wire.
inline bool OversizedWire(double x, double y, double z)
{
    return x > .5 && std::abs(x - y) < .001 && std::abs(x - z) < .001;
}

struct Matrix
{
    double m[16]{};
};

inline Matrix Product(const Matrix &a, const Matrix &b)
{
    Matrix result;
    for (int i = 0; i < 4; ++i)
        for (int j = 0; j < 4; ++j)
            for (int k = 0; k < 4; ++k)
                result.m[i*4+j] += a.m[i*4+k] * b.m[k*4+j];
    return result;
}

// Apply the morph before skinning. Translation must never reach normals.
// Meshopt packs the mesh's dequantization into the inverse bind matrices.
inline bool Pose(const Matrix *palette, int count, const float *joints, const float *weights,
                 float *position, float *normal)
{
    double p[3]{}, n[3]{}, sum = 0;
    for (int i = 0; i < 4; ++i)
    {
        const double w = weights[i];
        if (w == 0) continue;
        if (!(w > 0 && joints[i] >= 0 && joints[i] < count && joints[i] == int(joints[i]))) return false;
        const double *m = palette[int(joints[i])].m;
        sum += w;
        for (int j = 0; j < 3; ++j)
        {
            p[j] += w * (position[0]*m[j] + position[1]*m[4+j] + position[2]*m[8+j] + m[12+j]);
            if (normal)
                n[j] += w * (normal[0]*m[j] + normal[1]*m[4+j] + normal[2]*m[8+j]);
        }
    }
    if (!(sum > 0)) return false;
    const double length = std::sqrt(n[0]*n[0] + n[1]*n[1] + n[2]*n[2]);
    for (int j = 0; j < 3; ++j)
    {
        position[j] = float(p[j] / sum);
        if (normal && length > 0) normal[j] = float(n[j] / length);
        if (!std::isfinite(position[j]) || (normal && !std::isfinite(normal[j]))) return false;
    }
    return true;
}

struct UvTransform
{
    float u[3]{1, 0, 0}, v[3]{0, 1, 0};
    int channel = 0;
    void Set(float sx, float sy, float ox, float oy, float angle)
    {
        u[0] = std::cos(angle)*sx; u[1] = -std::sin(angle)*sy; u[2] = ox;
        v[0] = std::sin(angle)*sx; v[1] = std::cos(angle)*sy; v[2] = oy;
    }
};
}
