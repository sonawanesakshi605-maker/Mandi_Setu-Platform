/**
 * Weather Service
 * Uses OpenWeatherMap API when WEATHER_API_KEY is configured on the backend.
 * Never fabricates fake temperature or rainfall readings when unconfigured or offline.
 */

export async function getLocationWeather({ lat, lon, city = 'Nashik' }) {
  const apiKey = process.env.WEATHER_API_KEY?.trim();
  if (!apiKey) {
    return {
      configured: false,
      isLive: false,
      location: city,
      source: 'Unconfigured',
      message: 'WEATHER_API_KEY is not configured on backend. Configure it in backend/.env for live weather & alerts.',
      recommendations: [
        'Check local IMD / weather forecast before harvesting or transporting perishable produce like Onion and Tomato.',
        'Avoid open-bed truck transport during forecast rainfall without waterproof tarpaulin cover.'
      ]
    };
  }

  try {
    const query =
      lat && lon
        ? `lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`
        : `q=${encodeURIComponent(city)},IN`;
    const url = `https://api.openweathermap.org/data/2.5/forecast?${query}&units=metric&cnt=4&appid=${apiKey}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`OpenWeatherMap responded with HTTP ${res.status}`);
    }

    const data = await res.json();
    const current = data.list?.[0];
    if (!current) {
      throw new Error('Weather forecast list is empty');
    }

    const tempC = Math.round(current.main.temp * 10) / 10;
    const humidity = current.main.humidity;
    const rainProb = Math.round((current.pop || 0) * 100);
    const condition = current.weather?.[0]?.description || 'Clear';
    const locationName = data.city?.name || city;

    const alerts = [];
    const recommendations = [];
    if (rainProb >= 50) {
      alerts.push(`High rainfall probability (${rainProb}%) in next few hours.`);
      recommendations.push('Delay open-air drying/grading and cover produce during mandi transport.');
    } else {
      recommendations.push('Dry conditions suitable for harvesting, grading, and mandi dispatch.');
    }
    if (humidity >= 80) {
      alerts.push(`High humidity (${humidity}%): risk of fungal/storage spoilage.`);
      recommendations.push('Use ventilated crates/bags for Onion and Potato storage.');
    }
    if (tempC >= 38) {
      alerts.push(`High heat (${tempC}°C): transport perishables early morning or evening.`);
    }

    return {
      configured: true,
      isLive: true,
      location: locationName,
      temperatureC: tempC,
      humidity,
      rainfallProbability: rainProb,
      condition,
      alerts,
      recommendations,
      source: 'OpenWeatherMap Live API',
      lastUpdated: new Date().toISOString()
    };
  } catch (err) {
    return {
      configured: true,
      isLive: false,
      location: city,
      source: 'OpenWeatherMap (Unavailable)',
      message: `Weather API unavailable: ${err.message}`,
      recommendations: [
        'Live weather feed temporarily unavailable; verify local conditions before dispatch.'
      ]
    };
  }
}
