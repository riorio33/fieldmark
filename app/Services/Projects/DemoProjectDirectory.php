<?php

namespace App\Services\Projects;

use App\Contracts\ProjectDirectory;

/**
 * Stands in for the organisation-wide project directory, answering from the
 * fictional portfolio so no network access is needed.
 */
final class DemoProjectDirectory implements ProjectDirectory
{
    public function search(string $term, int $limit = 15): array
    {
        $needle = mb_strtolower(trim($term));

        if ($needle === '') {
            return [];
        }

        $matches = [];

        foreach (DemoPortfolio::projects() as $project) {
            if (str_contains($project['project_code'], $needle) || str_contains(mb_strtolower($project['project_name']), $needle)) {
                $matches[] = ['project_code' => $project['project_code'], 'project_name' => $project['project_name']];

                if (count($matches) === $limit) {
                    break;
                }
            }
        }

        return $matches;
    }

    public function findByNumbers(array $projectNumbers): array
    {
        $wanted = array_flip(array_map('strval', $projectNumbers));
        $records = [];

        foreach (DemoPortfolio::projects() as $project) {
            if (isset($wanted[$project['project_code']])) {
                $records[] = [
                    'project_code' => $project['project_code'],
                    'project_name' => $project['project_name'],
                    'country' => $project['country'],
                    'latitude' => $project['latitude'],
                    'longitude' => $project['longitude'],
                ];
            }
        }

        return $records;
    }
}
