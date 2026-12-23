// SPDX-License-Identifier: MIT
// Standalone probe for the same position, normal, lighting and walk math used in the plugin.
#include "ThirdBeisHaMikdashEnginePack/Source/ThirdBeisHaMikdashEnginePack/Private/TempleRendering.h"
#include <cassert>

using namespace TempleRendering;

static bool Near(double a, double b)
{
    return std::abs(a - b) < 1.e-5;
}

int main()
{
    // Sunlit white diffuse stone needs log2(8 * luminance in cd/m²) EV100.
    const double whiteEV = std::log2(8 * NoonLux / 3.14159265);
    assert(NoonLux >= 80000 && whiteEV - DayBias < MaxEV && DayBias <= 0);
    assert(MinEV < 0 && MoonLux > .1f && MoonLux < 1.f);
    assert(MaxSubStepCm <= 30 && Supported(true, false, 1., 24.));
    assert(!Supported(true, true, 1., 0.) && !Supported(false, false, 1., 0.));
    assert(!Supported(true, false, 1., -39.) && !Supported(true, false, .1, 0.));
    assert(!Supported(true, false, 1., 43.) && Supported(true, false, .6, -20.));
    assert(OversizedWire(.951, .951, .951) && !OversizedWire(.023, .951, .023));

    UvTransform t;
    t.Set(43, 15, .25f, .5f, 0);
    assert(Near(t.u[0] + t.u[2], 43.25) && Near(t.v[1] + t.v[2], 15.5));
    t.Set(4, 7, .25f, .5f, 1.57079633f);
    assert(Near(t.u[0], 0) && Near(t.u[1], -7) && Near(t.v[0], 4) && Near(t.v[1], 0));

    // Meshopt writes the dequantization and hand offset in the inverse bind.
    // The hand rotates +X up to glTF +Y, then translates in metres.
    const Matrix hand{{0,1,0,0, -1,0,0,0, 0,0,1,0, .5,1.1,.25,1}};
    const Matrix bind{{.098,0,0,0, 0,.098,0,0, 0,0,.098,0, .05,0,0,1}};
    Matrix palette[] = {Product(bind, hand), Product(bind, hand)};
    palette[1].m[12] += .04;
    const float joints[]{0,1,0,0}, weights[]{127.f/255, 127.f/255, 0, 0};
    float low[]{-1,0,0}, high[]{1,0,0}, n[]{1,0,0};
    assert(Pose(palette, 2, joints, weights, low, n));
    assert(Pose(palette, 2, joints, weights, high, nullptr));
    assert(Near(n[0], 0) && Near(n[1], 1) && Near(n[2], 0));
    assert(Near(high[0], .52) && Near(high[1], 1.248) && Near(high[2], .25));
    assert(Near(high[1] - low[1], .196)); // 19.6 cm, not a two metre bowl
    assert(!Pose(palette, 1, joints, weights, low, nullptr));
    const float zero[4]{};
    assert(!Pose(palette, 2, joints, zero, low, nullptr));
    // Another use of the same source mesh, posed upright as a full figure.
    const Matrix body{{.85,0,0,0, 0,.85,0,0, 0,0,.85,0, 0,.85,0,1}};
    float head[]{0,1,0}, feet[]{0,-1,0};
    assert(Pose(&body, 1, zero, weights, head, nullptr));
    assert(Pose(&body, 1, zero, weights, feet, nullptr));
    assert(Near(head[1] - feet[1], 1.7) && Near(feet[1], 0));
}
