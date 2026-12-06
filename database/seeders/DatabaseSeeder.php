<?php

namespace Database\Seeders;

use App\Models\Parameter;
use App\Models\Project;
use App\Models\User;
use App\Services\Projects\DemoPortfolio;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    private const GROSS_AREA = '80ebf141-f5ba-48b5-8ac9-36134b192ce9';

    private const NET_AREA = 'a65fb115-cb90-47ba-b579-f3ef60c3272c';

    private const STOREYS = 'a149e2cf-b91f-4c06-a8db-958872ad2521';

    private const HEIGHT = '16705438-6175-435a-bf20-f65153e5cf2a';

    private const FLOOR_TO_FLOOR = '54ede60c-c89a-40b1-aacc-b26c080f8f7d';

    /**
     * Loads the fictional projects and gives roughly half of them parameter values.
     * Safe to run repeatedly: it does nothing once projects exist.
     */
    public function run(): void
    {
        User::demo();

        if (Project::query()->exists()) {
            return;
        }

        $parameterTypes = $this->parameterTypes();
        $now = now();

        Parameter::query()->insert(array_map(fn (array $type) => [
            'id' => $type['id'],
            'name' => $type['name'],
            'data_type' => $type['data_type'],
            'created_at' => $now,
            'updated_at' => $now,
        ], $parameterTypes));

        $projects = DemoPortfolio::projects();

        foreach (array_chunk($projects, 200) as $chunk) {
            Project::query()->insert(array_map(fn (array $project) => [
                'project_code' => $project['project_code'],
                'project_name' => $project['project_name'],
                'country' => $project['country'],
                'latitude' => $project['latitude'],
                'longitude' => $project['longitude'],
            ], $chunk));
        }

        $rows = [];

        foreach ($projects as $project) {
            if (! $project['populated']) {
                continue;
            }

            foreach ($this->valuesFor($project['project_code'], $parameterTypes) as $parameterId => $value) {
                $type = $parameterTypes[$parameterId];
                $unit = $type['unit'] ?? null;

                // Each value is stored as raw JSON plus flattened, searchable columns.
                $rows[] = [
                    'project_code' => $project['project_code'],
                    'parameter_id' => $parameterId,
                    'value_json' => json_encode(
                        $unit === null ? ['value' => $value] : ['value' => $value, 'unit' => ['symbol' => $unit]],
                        JSON_UNESCAPED_UNICODE,
                    ),
                    'value_text' => $type['data_type'] === 'string' ? $value : null,
                    'value_number' => $type['data_type'] === 'number' ? $value : null,
                    'unit_symbol' => $unit,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('project_parameters')->insert($chunk);
        }
    }

    /**
     * The parameter list is shared with the front end, which uses it to group parameters into templates.
     *
     * @return array<string, array<string, mixed>>
     */
    private function parameterTypes(): array
    {
        $templates = json_decode(file_get_contents(resource_path('js/data/parameters.json')), true, flags: JSON_THROW_ON_ERROR);
        $types = [];

        foreach ($templates as $template) {
            foreach ($template['items'] as $item) {
                $types[$item['parameter_type']['id']] = $item['parameter_type'];
            }
        }

        return $types;
    }

    /**
     * Most parameters are recorded for a populated project, but not all, so comparisons show gaps.
     *
     * @param  array<string, array<string, mixed>>  $parameterTypes
     * @return array<string, string|float>
     */
    private function valuesFor(string $projectCode, array $parameterTypes): array
    {
        $values = [];

        foreach ($parameterTypes as $id => $type) {
            if (DemoPortfolio::unit("recorded|$projectCode|$id") < 0.8) {
                $values[$id] = $this->draw($projectCode, $type);
            }
        }

        // Keep the headline dimensions consistent with each other.
        if (isset($values[self::STOREYS], $values[self::FLOOR_TO_FLOOR], $values[self::HEIGHT])) {
            $values[self::HEIGHT] = round($values[self::STOREYS] * $values[self::FLOOR_TO_FLOOR] + 1.5, 1);
        }

        if (isset($values[self::GROSS_AREA], $values[self::NET_AREA])) {
            $efficiency = 0.72 + DemoPortfolio::unit("efficiency|$projectCode") * 0.13;
            $values[self::NET_AREA] = round($values[self::GROSS_AREA] * $efficiency);
        }

        return $values;
    }

    /**
     * @param  array<string, mixed>  $type
     */
    private function draw(string $projectCode, array $type): string|float
    {
        $chance = DemoPortfolio::unit("value|$projectCode|{$type['id']}");

        if ($type['data_type'] === 'string') {
            return $type['choices'][(int) floor($chance * count($type['choices']))];
        }

        [$min, $max] = $type['range'];

        // Wide ranges such as floor area are weighted towards the lower end, as real portfolios are.
        $position = $min > 0 && $max / $min > 10 ? $chance ** 2 : $chance;

        return round($min + ($max - $min) * $position, $type['decimals'] ?? 0);
    }
}
