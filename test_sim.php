<?php
require_once __DIR__ . '/api/services/SuggestionEngine.php';

$a = "Joseph";
$b = "Remígio";

$simF = SuggestionEngine::similaridadeFonetica($a, $b);

// Reflection to call private simLev
$method = new ReflectionMethod('SuggestionEngine', 'simLev');
$method->setAccessible(true);
$simL = $method->invoke(null, $a, $b);

echo "Test 1 ($a vs $b):\n";
echo "simF: $simF \n";
echo "simL: $simL \n";

$a2 = "Pascoal";
$b2 = "Luis";
$simF2 = SuggestionEngine::similaridadeFonetica($a2, $b2);
$simL2 = $method->invoke(null, $a2, $b2);
echo "\nTest 2 ($a2 vs $b2):\n";
echo "simF: $simF2 \n";
echo "simL: $simL2 \n";
