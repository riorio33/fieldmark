<?php

namespace App\Services\Projects;

/**
 * The fictional projects behind the demo. Names are invented and each project is
 * scattered around a real city so the map has something to show; none of them
 * refers to a real building, client or organisation.
 */
final class DemoPortfolio
{
    /**
     * City, country as the project directory records it, latitude, longitude, number of projects.
     */
    private const LOCATIONS = [
        ['London', 'England', 51.507, -0.128, 26],
        ['Manchester', 'England', 53.480, -2.243, 9],
        ['Birmingham', 'England', 52.486, -1.890, 7],
        ['Bristol', 'England', 51.454, -2.588, 6],
        ['Leeds', 'England', 53.801, -1.549, 5],
        ['Newcastle', 'England', 54.978, -1.618, 4],
        ['Edinburgh', 'Scotland', 55.953, -3.188, 5],
        ['Glasgow', 'Scotland', 55.864, -4.252, 4],
        ['Cardiff', 'Wales', 51.481, -3.179, 4],
        ['Belfast', 'Northern Ireland', 54.597, -5.930, 3],
        ['Dublin', 'Ireland', 53.349, -6.260, 8],
        ['New York', 'United States of America', 40.713, -74.006, 12],
        ['San Francisco', 'United States of America', 37.775, -122.419, 9],
        ['Los Angeles', 'United States of America', 34.052, -118.244, 7],
        ['Chicago', 'United States of America', 41.878, -87.630, 6],
        ['Boston', 'United States of America', 42.360, -71.059, 5],
        ['Seattle', 'United States of America', 47.606, -122.332, 4],
        ['Houston', 'United States of America', 29.760, -95.370, 3],
        ['Toronto', 'Canada', 43.653, -79.383, 7],
        ['Vancouver', 'Canada', 49.283, -123.121, 4],
        ['Montreal', 'Canada', 45.502, -73.567, 3],
        ['Sydney', 'Australia', -33.869, 151.209, 12],
        ['Melbourne', 'Australia', -37.814, 144.963, 10],
        ['Brisbane', 'Australia', -27.470, 153.026, 6],
        ['Perth', 'Australia', -31.952, 115.861, 4],
        ['Auckland', 'New Zealand', -36.848, 174.763, 4],
        ['Shanghai', 'China', 31.230, 121.474, 9],
        ['Beijing', 'China', 39.904, 116.407, 6],
        ['Shenzhen', 'China', 22.543, 114.058, 6],
        ['Chengdu', 'China', 30.573, 104.066, 3],
        ['Hong Kong', 'Hong Kong', 22.320, 114.170, 8],
        ['Singapore', 'Singapore', 1.352, 103.820, 8],
        ['Tokyo', 'Japan', 35.677, 139.650, 6],
        ['Osaka', 'Japan', 34.694, 135.502, 3],
        ['Seoul', 'South Korea', 37.567, 126.978, 4],
        ['Kuala Lumpur', 'Malaysia', 3.139, 101.687, 4],
        ['Bangkok', 'Thailand', 13.756, 100.502, 3],
        ['Ho Chi Minh City', 'Vietnam', 10.823, 106.630, 3],
        ['Jakarta', 'Indonesia', -6.209, 106.846, 2],
        ['Manila', 'Philippines', 14.600, 120.984, 3],
        ['Mumbai', 'India', 19.076, 72.878, 6],
        ['Bengaluru', 'India', 12.972, 77.595, 4],
        ['Delhi', 'India', 28.614, 77.209, 4],
        ['Dubai', 'United Arab Emirates', 25.205, 55.271, 6],
        ['Riyadh', 'Saudi Arabia', 24.713, 46.675, 4],
        ['Doha', 'Qatar', 25.286, 51.531, 3],
        ['Istanbul', 'Turkiye', 41.008, 28.978, 5],
        ['Berlin', 'Germany', 52.520, 13.405, 7],
        ['Frankfurt', 'Germany', 50.111, 8.682, 5],
        ['Munich', 'Germany', 48.135, 11.582, 4],
        ['Amsterdam', 'Netherlands', 52.368, 4.904, 6],
        ['Copenhagen', 'Denmark', 55.676, 12.568, 4],
        ['Stockholm', 'Sweden', 59.329, 18.069, 3],
        ['Oslo', 'Norway', 59.914, 10.752, 2],
        ['Helsinki', 'Finland', 60.170, 24.938, 2],
        ['Warsaw', 'Poland', 52.230, 21.012, 5],
        ['Prague', 'Czech Republic', 50.076, 14.438, 3],
        ['Vienna', 'Austria', 48.208, 16.374, 2],
        ['Zurich', 'Switzerland', 47.377, 8.542, 3],
        ['Brussels', 'Belgium', 50.850, 4.352, 2],
        ['Paris', 'France', 48.857, 2.352, 6],
        ['Lyon', 'France', 45.764, 4.836, 2],
        ['Madrid', 'Spain', 40.417, -3.704, 6],
        ['Barcelona', 'Spain', 41.385, 2.173, 4],
        ['Lisbon', 'Portugal', 38.722, -9.139, 3],
        ['Milan', 'Italy', 45.464, 9.190, 5],
        ['Rome', 'Italy', 41.903, 12.496, 3],
        ['Johannesburg', 'South Africa', -26.204, 28.047, 5],
        ['Cape Town', 'South Africa', -33.925, 18.424, 4],
        ['Nairobi', 'Kenya', -1.292, 36.822, 3],
        ['Lagos', 'Nigeria', 6.524, 3.379, 3],
        ['Cairo', 'Egypt', 30.044, 31.236, 2],
        ['Casablanca', 'Morocco', 33.573, -7.590, 2],
        ['São Paulo', 'Brazil', -23.551, -46.633, 4],
        ['Mexico City', 'Mexico', 19.433, -99.133, 3],
        ['Bogotá', 'Colombia', 4.711, -74.072, 2],
        ['Santiago', 'Chile', -33.449, -70.669, 2],
        ['Buenos Aires', 'Argentina', -34.604, -58.382, 2],
        ['Lima', 'Peru', -12.046, -77.043, 1],
    ];

    private const NAME_STEMS = [
        'Harbourside', 'Riverbend', 'Northgate', 'Kingfisher', 'Orchard', 'Foundry', 'Lantern', 'Meridian',
        'Saltmarsh', 'Copperfield', 'Ashdown', 'Larkfield', 'Kestrel', 'Old Mill', 'Quayside', 'Millbrook',
        'Stonebridge', 'Heron', 'Juniper', 'Beacon', 'Tannery', 'Greenway', 'Silverline', 'Wharf',
        'Elmstead', 'Cinder', 'Marlow', 'Pinnacle', 'Thistle', 'Brightwater', 'Hollin', 'Saffron',
    ];

    private const NAME_TYPES = [
        'Tower', 'Library', 'Campus', 'Interchange', 'Hospital', 'Arena', 'Quarter', 'Exchange', 'Terminal',
        'Gallery', 'Works', 'Pavilion', 'Science Park', 'Residences', 'Civic Centre', 'Data Centre',
        'Academy', 'Market Hall', 'Concert Hall', 'Research Institute', 'Station',
    ];

    /** @var list<array{project_code: string, project_name: string, country: string, latitude: float, longitude: float, populated: bool}>|null */
    private static ?array $projects = null;

    /**
     * @return list<array{project_code: string, project_name: string, country: string, latitude: float, longitude: float, populated: bool}>
     */
    public static function projects(): array
    {
        if (self::$projects !== null) {
            return self::$projects;
        }

        $projects = [];
        $stems = count(self::NAME_STEMS);
        $types = count(self::NAME_TYPES);

        foreach (self::LOCATIONS as [$city, $country, $latitude, $longitude, $count]) {
            for ($i = 0; $i < $count; $i++) {
                $index = count($projects);
                $code = sprintf('%05d', 10200 + $index * 37);

                // 32 stems and 21 types share no factor, so stepping through both together gives 672 distinct names.
                $name = self::NAME_STEMS[$index % $stems].' '.self::NAME_TYPES[$index % $types];

                $projects[] = [
                    'project_code' => $code,
                    'project_name' => $name,
                    'country' => $country,
                    'latitude' => round($latitude + (self::unit("lat|$code") - 0.5) * 0.5, 6),
                    'longitude' => round($longitude + (self::unit("lng|$code") - 0.5) * 0.7, 6),
                    'populated' => self::unit("populated|$code") < 0.55,
                ];
            }
        }

        return self::$projects = $projects;
    }

    /**
     * Stable pseudo-random number in [0, 1) derived from a key, so every run produces the same data.
     */
    public static function unit(string $key): float
    {
        return (crc32($key) % 100000) / 100000;
    }
}
